// CMS 조회 전용
const cfg = require('./config.json');
const { withPage } = require('./browser');
// Aside 백그라운드 탭에서 CMS 페이지를 열고 fn(arg)을 페이지 안에서 실행한다. fn은 페이지 안 코드라 바깥 변수를 쓰지 않는다.
const run = (url, fn, arg) => withPage(`async (t, A) => { const e = await cmsOpen(t, A.url); return e ? { error: e } : t.evaluate(${fn.toString()}, A.arg); }`, { url, arg });
// 큰 목록은 Aside 한 번 실행 제한(120초)에 걸리지 않게 나눠서 돌린다
const chunks = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };

// ── 세트상품 목록 ──────────────────────────────────────────────
// CMS 목록 API는 한 번의 검색에 최대 1,001건까지만 돌려준다. 등록자 검색 조건은 없고 상품구분(prod_gbn=ST)·기능구분1(class1)·상품코드(prod_cd) 조건은 서버에서 걸러진다.
// 기본 조회: 세트상품 최근 1,000건 / 추가 불러오기: 기능구분1별로 나눠 검색(1,000건이 넘는 묶음은 상품코드 글자별로 다시 나눔)해서 합친다.
const LIB = `
  const FIELDS = ['prod_cd','prod_nm','prod_gbn','mnuf_nm','bar_code','brand_nm','line_nm','class1_nm','class2_nm','price','use_yn','rgst_user'];
  const call = (o) => jQuery.ajax({ url: '/ProdProcess/List', type: 'GET', dataType: 'json', contentType: 'Application/json',
    data: Object.assign({ mode: 'R00', key_val: '', block_gbn: 'F', block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: '', curr_lang: 'KOR', prod_gbn: 'ST' }, o) });
  const map = (x) => { const o = {}; FIELDS.forEach(k => o[k] = x[k] == null ? '' : x[k]); o.prod_gbn = gfnGetFlagName('prod_gbn', x.prod_gbn) || x.prod_gbn; return o; };
  const query = async (extra) => { const rows = []; let capped = false;
    for (let p = 1; p <= 10; p++) { const d = ((await call(Object.assign({ curr_page: p }, extra))).data) || []; if (p === 1 && d[0] && Number(d[0].record_count) > 1000) capped = true; d.forEach(x => rows.push(map(x))); if (d.length < 100) break; }
    return { rows, capped }; };
`;
const scanBase = () => run(cfg.cms + '/Code/ProdList', new Function('return (async () => {' + LIB + ' const r = await query({}); return { rows: r.rows, capped: r.capped }; })()'));
// 기능구분1 하나씩 따로 실행 (한 번에 다 돌리면 Aside 실행 제한 120초를 넘는다)
const scanClass = (c) => run(cfg.cms + '/Code/ProdList', new Function('c', 'return (async () => {' + LIB + `
  const seen = new Map(); let capped = false, queries = 0;
  const add = (rows) => rows.forEach(x => seen.set(x.prod_cd, x));
  const r = await query({ class1: c }); queries++; add(r.rows);
  if (r.capped) { let sub = 0; for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ') { const q = await query({ class1: c, prod_cd: ch }); queries++; add(q.rows); sub += q.rows.length; if (q.capped) capped = true; } if (sub < 1000) capped = true; }
  return { rows: [...seen.values()], capped, queries }; })()`), c);
const scanFull = async () => {
  const cls = await run(cfg.cms + '/Code/ProdList', () => ({ cls: [...document.querySelectorAll('select[name="class1"] option')].map(o => o.value).filter(Boolean) }));
  if (cls.error) return cls;
  const seen = new Map(); let capped = false, queries = 0;
  for (const c of cls.cls) { const r = await scanClass(c); if (r.error) return r; r.rows.forEach(x => seen.set(x.prod_cd, x)); capped = capped || r.capped; queries += r.queries; }
  return { rows: [...seen.values()], capped, queries };
};

let G = null; const TTL = 5 * 60 * 1000;
const base = (refresh) => {
  if (refresh || !G || Date.now() - G.at > TTL) {
    const g = { at: Date.now(), full: false, capped: false };
    g.pending = scanBase().then(r => { if (r.error) { if (G === g) G = null; return r; } g.rows = new Map(r.rows.map(x => [x.prod_cd, x])); g.capped = r.capped; return g; });
    G = g;
  }
  return G;
};
exports.list = async (who, page, refresh, more) => {
  const key = String(who || '').trim().toLowerCase(), names = key ? new Set(key.split(',').map(s => s.trim()).filter(Boolean)) : null, g = base(refresh) /* 등록자는 쉼표로 여러 명 */, r0 = await g.pending; if (r0.error) return r0;
  if (more && !g.full) {
    g.fullP ||= scanFull().then(r => { if (!r.error) { r.rows.forEach(x => { if (!g.rows.has(x.prod_cd)) g.rows.set(x.prod_cd, x); }); g.full = true; g.capped = r.capped; } g.fullP = null; return r; });
    const r = await g.fullP; if (r && r.error) return r;
  }
  const all = [...g.rows.values()].filter(x => !names || names.has(String(x.rgst_user || '').trim().toLowerCase()));
  const size = cfg.maxItems, pages = Math.max(1, Math.ceil(all.length / size)), pg = Math.min(Math.max(1, page | 0 || 1), pages);
  return { rows: all.slice((pg - 1) * size, pg * size), total: all.length, page: pg, pages, size, scanned: g.rows.size, full: g.full, capped: g.capped, canMore: !g.full && all.length < 10 };
};
// CMS에 등록된 상품명 (상품코드가 정확히 일치하는 행)
exports.name = (cd) => run(cfg.cms + '/Code/ProdList', async (cd) => {
  const r = await jQuery.ajax({ url: '/ProdProcess/List', type: 'GET', dataType: 'json', contentType: 'Application/json',
    data: { mode: 'R00', key_val: '', block_gbn: 'F', block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: '', curr_lang: 'KOR', prod_cd: cd } });
  const m = ((r && r.data) || []).filter(x => String(x.prod_cd || '').trim().toLowerCase() === cd.toLowerCase());
  return m.length === 1 && String(m[0].prod_nm || '').trim() ? { name: String(m[0].prod_nm).trim() } : { error: 'NOT_FOUND' };
}, cd);

exports.detail = (cd) => run(cfg.cms + '/Code/ProdEdit?mode=MOD&key_val=' + encodeURIComponent(cd) + '&prod_cd=' + encodeURIComponent(cd), (cd) => {
  const f = document.querySelector('form[name=frmMain]');
  const pick = (n) => {
    const a = [...f.querySelectorAll('[name="' + n + '"]')], radio = a.filter(e => e.type === 'radio');
    if (radio.length) { const c = radio.find(e => e.checked); return c ? c.parentElement.textContent.trim() : ''; }
    const s = a.find(e => e.tagName === 'SELECT');
    if (s) return s.selectedIndex >= 0 ? s.options[s.selectedIndex].text.trim() : '';
    const t = a.find(e => e.type !== 'hidden' && e.type !== 'file') || a[0];
    return t ? t.value.trim() : '';
  };
  if (!f || pick('prod_cd').toLowerCase() !== cd.toLowerCase()) return { error: 'NOT_FOUND' };
  const S = [
    ['기본 분류', { cate:'카테고리', biz_gbn:'사업구분', prod_gbn:'상품구분', prod_cd:'상품코드', brand_nm:'브랜드', line_cd:'라인', class1:'기능구분1', class2:'기능구분2', class3:'기능구분3', bar_code:'바코드', use_yn:'사용여부', sku_status:'제품 상태' }],
    ['중량 · 포장 · 물류', { weight:'총 중량 (g)', price:'소비자가격 (Won)', prod_measure:'부피중량', inbox_cnt:'in Box', outbox_cnt:'Out Box', width:'가로(mm)', length:'세로(mm)', height:'높이(mm)', moq:'MOQ', exp_period:'만료일자 (제조일 기준 개월)' }],
    ['상품 정보', { mprod_cd:'제조사 상품코드', mprod_nm:'제조사 상품명', capa:'용량', hosu:'호수', color:'색상', skin_type:'스킨타입', details_des:'Detailed des.' }],
    ['통관 · 메모', { entry_nm:'미국통관 상품명', cpnp_no:'CPNP', scpn_no:'SCPN', remk:'비고' }]];
  return { sections: S.map(([title, m]) => ({ title, fields: Object.entries(m).map(([k, l]) => [l, k === 'cate' ? (document.querySelector('#cateValue') || {}).textContent || '' : pick(k)]) })) };
}, cd);

exports.cmps = (cd) => run(cfg.cms + '/Code/ProdCmps?prod_cd=' + encodeURIComponent(cd), async (cd) => {
  const r = await jQuery.ajax({ url: '/Sys/GetList', type: 'GET', dataType: 'json', contentType: 'Application/json', data: { sp_name: 'USP_PROD', sp_mode: 'R07', prod_cd: cd } });
  if (!r || r.err != 0) return { error: 'CMS_ERROR' };
  return { rows: (r.data || []).map(x => { const o = {}; ['prod_cd','prod_nm','qty','mnuf_nm','brand_nm','line_nm','class1_nm','class2_nm','weight','price'].forEach(k => o[k] = x[k] == null ? '' : x[k]); return o; }) };
}, cd);

// ── 번들 재고 산정용 데이터: SK-WH(WH000045) 가용재고 + 최근 14일 온라인 판매수량 ──
// 가용재고 = 재고 리포트(/ImsReport/Stock)의 avail_qty (재고 − 홀드), 판매수량 = 매출순서-상품(/ImsReport/SaleSeqProd)의 qtot (온라인, 취소 포함)
const SK_WH = 'WH000045', SALES_DAYS = 14;
// 최근 SALES_DAYS일 온라인 판매수량(SK-WH, 취소 포함) — { out: { 코드: 수량 } }
exports.salesRecent = (list) => run(cfg.cms + '/ImsReport/SaleSeqProd', async (a) => {
    await new Promise(r => setTimeout(r, 1500));
    const f = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), now = new Date();
    const base = getRequestParam('frmMain'); Object.assign(base, { curr_lang: 'KOR', comp_cd: 'CO000001', whouse_cd: a.wh, onoff_gbn: 'O', sdt: f(new Date(now.getTime() - a.days * 864e5)), edt: f(now) });
    const out = {};
    for (const c of a.codes) {
      apiHelper.setting({ config: enumApiType.ims, endpoint: '/api/get/report/sales/seq-prod', data: Object.assign({}, base, { prod_cd: c }) });
      const r = await apiHelper.sendGet(); if (r.resultCode !== '0000') return { error: 'CMS_ERROR', detail: r.resultMessage };
      const m = (r.data || []).filter(x => String(x.prod_cd || '').trim().toLowerCase() === c.toLowerCase());
      out[c] = m.reduce((s, x) => s + (Number(x.qtot) || 0), 0);
    }
    return { out };
  }, { codes: list, wh: SK_WH, days: SALES_DAYS });
exports.stockSales = async (codes) => {
  const list = [...new Set(codes.map(c => String(c).trim()).filter(Boolean))];
  const avail = await run(cfg.cms + '/ImsReport/Stock', async (a) => {
    await new Promise(r => setTimeout(r, 1500));
    const base = getRequestParam('frmMain'); Object.assign(base, { curr_lang: 'KOR', comp_cd: 'CO000001', whouse_cd: a.wh, sdt: '', edt: '', qty: '0' });
    const out = {};
    for (const c of a.codes) {
      apiHelper.setting({ config: enumApiType.ims, endpoint: '/api/get/report/stock/stocks', data: Object.assign({}, base, { prod_cd: c }) });
      const r = await apiHelper.sendGet(); if (r.resultCode !== '0000') return { error: 'CMS_ERROR', detail: r.resultMessage };
      const m = (r.data || []).filter(x => String(x.prod_cd || '').trim().toLowerCase() === c.toLowerCase());
      out[c] = m.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
    }
    return { out };
  }, { codes: list, wh: SK_WH });
  if (avail.error) return avail;
  const sales = await exports.salesRecent(list);
  if (sales.error) return sales;
  return { data: Object.fromEntries(list.map(c => [c, { avail: avail.out[c] ?? 0, salesRecent: sales.out[c] ?? 0 }])) };
};
// ── 번들 마진 계산용: 구성품별 공급가(평균단가)·SK-WH 가용재고·오포 가용재고 (CMS 재고 리포트 /ImsReport/Stock) ──
// 공급가 = 전 창고 평균단가(stock_ucost, KRW) — 마진 시트의 '입력.재고' 평균 단가와 같은 값. 가용재고 = 재고 − 홀드(avail_qty)
const OPO_WH = 'WH000028';
exports.compInfo = (codes) => run(cfg.cms + '/ImsReport/Stock', async (a) => {
  await new Promise(r => setTimeout(r, 1500));
  const base = getRequestParam('frmMain'); Object.assign(base, { curr_lang: 'KOR', comp_cd: 'CO000001', sdt: '', edt: '', qty: '0', biz_curr: '1', xrate: '1' });
  const get = async (code, wh) => {
    apiHelper.setting({ config: enumApiType.ims, endpoint: '/api/get/report/stock/stocks', data: Object.assign({}, base, { prod_cd: code, whouse_cd: wh }) });
    const r = await apiHelper.sendGet(); if (r.resultCode !== '0000') throw new Error(r.resultMessage || 'CMS');
    return (r.data || []).filter(x => String(x.prod_cd || '').trim().toLowerCase() === code.toLowerCase());
  };
  const out = {};
  try {
    for (const c of a.codes) {
      const all = await get(c, ''), sk = await get(c, a.sk), opo = await get(c, a.opo), sum = (rows) => rows.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
      out[c] = { ucost: all.length ? Number(all[0].stock_ucost) || 0 : 0, skAvail: sum(sk), opoAvail: sum(opo) };
    }
  } catch (e) { return { error: 'CMS_ERROR', detail: String(e.message).slice(0, 80) }; }
  return { data: out };
}, { codes: [...new Set(codes.map(c => String(c).trim()).filter(Boolean))], sk: SK_WH, opo: OPO_WH });
// CMS의 세트상품 코드 전체(소문자). 처음에는 기능구분별로 나눠 CMS를 훑어서 2분 남짓 걸리고, 이후 5분간 보관한다.
exports.setCodeSet = async () => { const r = await exports.list('', 1, false, true); if (r.error) return r; return { set: new Set([...G.rows.keys()].map(c => c.toLowerCase())), brandOf: new Map([...G.rows].map(([k, v]) => [k.toLowerCase(), String(v.brand_nm || '').trim()])), capped: G.capped }; };

// 주어진 상품코드들 중 CMS 상품구분이 세트상품인 코드 (코드가 정확히 일치하는 행만 본다). 소량(수백 건 이하)에 쓴다.
const setFlags1 = (codes) => run(cfg.cms + '/Code/ProdList', async (list) => {
  const set = [];
  for (const cd of list) {
    const r = await jQuery.ajax({ url: '/ProdProcess/List', type: 'GET', dataType: 'json', contentType: 'Application/json', data: { mode: 'R00', key_val: '', block_gbn: 'F', block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: '', curr_lang: 'KOR', prod_cd: cd } });
    const m = ((r && r.data) || []).find(x => String(x.prod_cd || '').trim().toLowerCase() === cd.toLowerCase());
    if (m && (gfnGetFlagName('prod_gbn', m.prod_gbn) || m.prod_gbn) === '세트상품') set.push(cd.toLowerCase());
  }
  return { set };
}, codes);
exports.setFlags = async (codes) => {
  const set = [];
  for (const part of chunks([...new Set(codes.map(c => String(c).trim()).filter(Boolean))].slice(0, 600), 80)) { const r = await setFlags1(part); if (r.error) return r; set.push(...r.set); }
  return { set };
};
// ── 공급가만 빠르게: 여러 세트코드의 구성품과 평균단가를 한 번에 읽는다 (재고·판매량은 읽지 않는다). 한 번에 40건까지. ──
exports.costsBatch = async (codes) => {
  const list = [...new Set(codes.map(c => String(c).trim()).filter(Boolean))].slice(0, 40);
  const a = await run(cfg.cms + '/Code/ProdList', async (list) => {
    const out = {};
    for (const cd of list) {
      const r = await jQuery.ajax({ url: '/Sys/GetList', type: 'GET', dataType: 'json', contentType: 'Application/json', data: { sp_name: 'USP_PROD', sp_mode: 'R07', prod_cd: cd } });
      if (!r || r.err != 0) return { error: 'CMS_ERROR' };
      out[cd] = (r.data || []).map(x => ({ code: String(x.prod_cd || '').trim(), name: x.prod_nm || '', qty: Number(x.qty) || 0 }));
    }
    return { out };
  }, list);
  if (a.error) return a;
  const comps = [...new Set(Object.values(a.out).flat().map(x => x.code))];
  const costOf = (part) => run(cfg.cms + '/ImsReport/Stock', async (comps) => {
    await new Promise(r => setTimeout(r, 1500));
    const base = getRequestParam('frmMain'); Object.assign(base, { curr_lang: 'KOR', comp_cd: 'CO000001', whouse_cd: '', sdt: '', edt: '', qty: '0', biz_curr: '1', xrate: '1' });
    const cost = {};
    try {
      for (const c of comps) {
        apiHelper.setting({ config: enumApiType.ims, endpoint: '/api/get/report/stock/stocks', data: Object.assign({}, base, { prod_cd: c }) });
        const r = await apiHelper.sendGet(); if (r.resultCode !== '0000') throw new Error(r.resultMessage || 'CMS');
        const m = (r.data || []).filter(x => String(x.prod_cd || '').trim().toLowerCase() === c.toLowerCase());
        cost[c] = m.length ? Number(m[0].stock_ucost) || 0 : 0;
      }
    } catch (e) { return { error: 'CMS_ERROR', detail: String(e.message).slice(0, 80) }; }
    return { cost };
  }, part);
  const b = { cost: {} };
  for (const part of chunks(comps, 25)) { const r = await costOf(part); if (r.error) return r; Object.assign(b.cost, r.cost); }
  const rows = {};
  for (const cd of list) { const cs = (a.out[cd] || []).map(x => ({ ...x, ucost: b.cost[x.code] || 0 })); rows[cd] = { cost: Math.round(cs.reduce((s, x) => s + x.ucost * x.qty, 0) * 100) / 100, costMissing: cs.filter(x => !x.ucost).map(x => x.code), comps: cs, none: !cs.length }; }
  return { rows };
};
// CMS 로그인 여부 (자동화 브라우저 기준): true | { error: 'LOGIN_REQUIRED' | 'TIMEOUT' | ... }
exports.loginOk = () => run(cfg.cms + '/Code/ProdList', () => true);