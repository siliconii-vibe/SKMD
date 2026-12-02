const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const CFG_PATH = path.join(__dirname, 'config.json');
const cfg = require('./config.json');
// 접속 코드가 비어 있으면 만들어 config.json에 저장한다 (github.io 화면 → 터널로 들어오는 요청은 이 코드가 있어야 한다)
if (!cfg.accessCode) { cfg.accessCode = crypto.randomBytes(18).toString('base64url'); fs.writeFileSync(CFG_PATH, JSON.stringify(cfg, null, 2)); }
const C = require('./cms'), K = require('./sk'), B = require('./bundle'), T = require('./thumb'), BR = require('./browser');
const VERSION = '2.0.0-aside';
const HOSTS = [`127.0.0.1:${cfg.port}`, `localhost:${cfg.port}`].concat(cfg.publicHost ? [cfg.publicHost] : []); // publicHost: ngrok 고정 주소
const LOCAL_ORIGINS = [`http://127.0.0.1:${cfg.port}`, `http://localhost:${cfg.port}`].concat(cfg.publicHost ? ['https://' + cfg.publicHost] : []);
const STATUS = { LOGIN_REQUIRED: 401, SK_LOGIN_REQUIRED: 401, LOGIN_MANUAL: 401, LOGIN_FAILED: 401, ACCESS_CODE: 401, NOT_FOUND: 404, QUEUE_FULL: 429 };
const LOG_DIR = path.join(__dirname, 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });

// 번들 작업(시험 입력·등록·썸네일·판매가 입력)은 한 건씩 차례로 처리한다. 대기 10건을 넘으면 QUEUE_FULL
let jobChain = Promise.resolve(), jobWaiting = 0;
const serial = (fn) => {
  if (jobWaiting >= 10) return Promise.resolve({ error: 'QUEUE_FULL' });
  jobWaiting++;
  const p = jobChain.then(() => { jobWaiting--; return fn(); });
  jobChain = p.catch(() => {});
  return p;
};

const bundle = (cd, submit) => serial(async () => {
  {
    const c = await C.cmps(cd);
    if (c.error) return c;
    if (!c.rows.length) return { error: 'CMPS_NONE' };
    const dup = await K.find(cd);
    if (dup.error) return dup;
    if (dup.rows.length && submit) return { error: 'SK_DUP' };
    const parts = [];
    for (const r of c.rows) {
      const code = String(r.prod_cd).trim(), qty = Number(r.qty);
      if (!(Number.isInteger(qty) && qty > 0)) return { error: 'CMPS_QTY', detail: code };
      const sk = await K.read(code);
      if (sk.error) return { ...sk, detail: code };
      parts.push({ code, qty, weight: r.weight, sk });
    }
    const d = B.build(cd, parts);
    if (d.linkError) return { error: 'SK_SOURCE', detail: '구성상품 ID를 읽지 못했습니다: ' + d.linkError };
    // 재고: CMS SK-WH 가용재고와 최근 28일 판매량으로 보수적으로 산정 (스타일코리안 화면의 재고값은 쓰지 않는다)
    const ss = await C.stockSales(parts.map(p => p.code));
    if (ss.error) return ss;
    const st = B.stock(parts, ss.data);
    d.stock = st.qty; d.sellable = st.cap; d.fields.it_stock_qty = st.qty; d.warn.push(...st.warn);
    if (d.fields.it_price === '' || d.fields.it_price !== d.fields.it_cust_price || !d.category || !d.brand || !d.fields.hs_code || !d.fields.hts_code) return { error: 'SK_SOURCE', detail: d.warn.join(' ') };
    try {
      const t = await T.compose(parts.map(p => ({ url: p.sk.thumb, qty: p.qty })));
      d.thumb = t.webp;
      if (t.margin < 18) d.warn.push('썸네일 여백이 20px보다 좁습니다(' + t.margin + 'px).');
      if (t.cards) d.warn.push('배경이 있는 연출 사진은 누끼 없이 카드로 배치했습니다.');
    } catch (e) { return { error: 'THUMB', detail: e.message.slice(0, 80) }; }
    const nm = await C.name(cd); // 상품명은 CMS에 등록된 이름 그대로
    if (nm.error) return nm;
    // 제1규칙: CMS 이름 우선 → 제2규칙: 용량·입수량이 없으면 구성품 정보로 보완 → 표기 규칙(ea→EA, Title Case)
    const sup = B.supplementName(nm.name, parts);
    if (sup.added) d.warn.push(`CMS 이름에 용량·입수량이 없어 구성품 정보로 덧붙였습니다: ${sup.name}`);
    const fname = B.formatName(sup.name);
    if (fname !== sup.name) d.warn.push(`상품명 표기 규칙을 적용했습니다: ${sup.name} → ${fname}`);
    if (!B.hasVolume(fname)) d.warn.push('상품명에 용량(ml·g·EA 등)이 없습니다.' + (sup.reason ? ` (${sup.reason})` : '') + ' CMS 상품명을 확인하세요.');
    nm.name = fname; d.fields.it_name = fname;
    if (dup.rows.length) d.warn.push('이미 있는 SKU라 실제 등록은 되지 않습니다.');
    const info = { sku: cd, brand: d.brand, name: nm.name, weight: d.fields.s2_weight, measure: d.fields.s2_prod_measure, price: d.fields.it_price, cust: d.fields.it_cust_price, stock: d.stock, stockBy: st.by, sellable: d.sellable, category: d.category, warn: d.warn };
    const r = await K.create(d, submit);
    if (r.error || !submit) return { ...info, ...r };
    const chk = await K.find(cd); // 등록 여부는 목록 재검색으로만 판단
    if (chk.error || chk.rows.length !== 1) return { ...info, error: 'SK_UNCONFIRMED' };
    return { ...info, id: chk.rows[0].id };
  }
});

// 번들 썸네일만 만들어 본다 (스타일코리안 등록 화면은 열지 않는다)
const thumb = (cd) => serial(async () => {
  {
    const c = await C.cmps(cd);
    if (c.error) return c;
    if (!c.rows.length) return { error: 'CMPS_NONE' };
    const items = [];
    for (const r of c.rows) {
      const code = String(r.prod_cd).trim(), qty = Number(r.qty);
      if (!(Number.isInteger(qty) && qty > 0)) return { error: 'CMPS_QTY', detail: code };
      const sk = await K.read(code);
      if (sk.error) return { ...sk, detail: code };
      items.push({ url: sk.thumb, qty });
    }
    try { return await T.compose(items); } catch (e) { return { error: 'THUMB', detail: e.message.slice(0, 80) }; }
  }
});
// 번들 마진 계산 1건: 스타일코리안 가격·수기재고 + CMS 구성품 공급가·가용재고 (읽기 전용). 여러 건은 화면이 하나씩 순서대로 요청한다.
const num = (s) => { const n = Number(String(s ?? '').replace(/,/g, '')); return String(s ?? '').trim() !== '' && Number.isFinite(n) ? n : null; };
async function margin(cd) {
  const c = await C.cmps(cd);
  if (c.error) return c;
  if (!c.rows.length) return { error: 'CMPS_NONE' };
  const sk = await K.read(cd); // 스타일코리안에 올라간 번들 (이름·판매가·시중가·수기재고)
  if (sk.error) return { ...sk, detail: cd };
  const info = await C.compInfo(c.rows.map(r => String(r.prod_cd).trim()));
  if (info.error) return info;
  const sr = await C.salesRecent(c.rows.map(r => String(r.prod_cd).trim())); // 최근 14일 온라인 판매수량 (적정재고 계산용)
  if (sr.error) return sr;
  const comps = c.rows.map(r => { const code = String(r.prod_cd).trim(), i = info.data[code] || {}, qty = Number(r.qty) || 0;
    return { code, name: r.prod_nm || '', qty, ucost: i.ucost || 0, skAvail: i.skAvail ?? null, opoAvail: i.opoAvail ?? null, sales14: sr.out[code] ?? 0 }; });
  const ideal = B.stock(comps.map(k => ({ code: k.code, qty: k.qty })), Object.fromEntries(comps.map(k => [k.code, { avail: k.skAvail || 0, salesRecent: k.sales14 }]))); // 적정재고: SK-WH 가용재고와 최근 14일 판매량 기준
  return { sku: cd, name: sk.it_name, msrp: num(sk.it_cust_price), price: num(sk.it_price), stock: num(sk.it_stock_qty), ideal: ideal.qty, idealBy: ideal.by, cost: Math.round(comps.reduce((s, x) => s + x.ucost * x.qty, 0) * 100) / 100, costMissing: comps.filter(x => !x.ucost).map(x => x.code), comps };
}
// 세트코드 전체조회: 스타일코리안 어드민(수기관리 Y, 판매중 Y/N 선택) ∩ CMS 세트상품. 오래 걸려서 백그라운드 작업으로 돌리고 화면이 진행률을 확인한다.
let status = null, job = null, brandCache = null; // brandCache: 스타일코리안 브랜드 목록(30분 보관)
async function runSetJob(onSale, brand) {
  const j = job = { state: 'running', phase: 'CMS 세트상품 목록 확인', done: 0, total: 0, onSale, brand: brand ? brand.nm : null, rows: null, error: null };
  try {
    if (brand) { // 브랜드별: 스타일코리안 브랜드 검색(수기관리 Y) → CMS에서 세트상품인지 확인 (CMS 전체를 훑지 않아 빠르다)
      j.phase = '스타일코리안 브랜드 상품 읽기';
      const sk = await K.listManual(onSale, (d, t) => { j.done = d; j.total = t; }, brand.nm, 'brand'); if (sk.error) throw Object.assign(new Error('SK'), { code: sk.error });
      const want = brand.nm.toLowerCase(), mine = sk.rows.filter(r => { const m = /^\[([^\]]+)\]/.exec(r.name); return !m || m[1].trim().toLowerCase() === want; }); // 이름 앞 [브랜드]가 다른 브랜드면 제외
      j.phase = 'CMS 세트상품 여부 확인'; j.done = 0; j.total = 0;
      const fl = await C.setFlags(mine.map(r => r.sku)); if (fl.error) throw Object.assign(new Error('CMS'), { code: fl.error });
      const set = new Set(fl.set); j.rows = mine.filter(r => set.has(r.sku.toLowerCase())); j.skCount = mine.length; j.cmsCount = fl.set.length; j.cmsCapped = false;
    } else {
    const cs = await C.setCodeSet(); if (cs.error) throw Object.assign(new Error('CMS'), { code: cs.error });
    j.phase = '스타일코리안 수기관리 상품 읽기';
    const sk = await K.listManual(onSale, (d, t) => { j.done = d; j.total = t; }); if (sk.error) throw Object.assign(new Error('SK'), { code: sk.error });
    j.rows = sk.rows.filter(r => cs.set.has(r.sku.toLowerCase())); j.skCount = sk.rows.length; j.cmsCount = cs.set.size; j.cmsCapped = !!cs.capped;
    }
    j.state = 'done';
  } catch (e) { j.state = 'error'; j.error = e.code || 'BROWSER'; }
}
const json = (res, r) => { res.__code = r.error || 'OK'; res.writeHead(r.error ? STATUS[r.error] || 502 : 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(r)); };
const deny = (res, code, err) => { res.__code = err || String(code); res.writeHead(code, err ? { 'Content-Type': 'application/json; charset=utf-8' } : {}); res.end(err ? JSON.stringify({ error: err }) : undefined); };
// 접속 코드 비교 (길이가 다르면 거부, 같으면 timingSafeEqual)
const codeOk = (v) => { const a = Buffer.from(String(v || '')), b = Buffer.from(String(cfg.accessCode || '')); return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b); };
// 로그: 시각, 경로, 상품코드, 결과 코드, cf-connecting-ip (비밀번호·접속 코드는 남기지 않는다)
const accessLog = (req, res, u) => { try { fs.appendFileSync(path.join(LOG_DIR, 'access.log'), [new Date().toISOString(), req.method, u ? u.pathname : '-', u ? (u.searchParams.get('prod_cd') || '').slice(0, 60) : '', res.__code || res.statusCode, req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local'].join('\t') + '\n'); } catch {} };
const loginWord = (r, okv) => r === okv ? 'ok' : r && /LOGIN/.test(r.error || '') ? 'login' : 'error';
http.createServer(async (req, res) => {
  let u = null; res.on('finish', () => { if (u && u.pathname.startsWith('/api/')) accessLog(req, res, u); });
  if (!HOSTS.includes(req.headers.host)) return deny(res, 403);
  // CORS: 허용한 github.io 출처만. 같은 PC(127.0.0.1)에서 연 화면은 그대로 통과
  const origin = req.headers.origin, remoteOk = !!cfg.allowedOrigin && origin === cfg.allowedOrigin;
  if (req.method === 'OPTIONS') { if (!remoteOk) return deny(res, 403); res.writeHead(204, { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Headers': 'x-access-code, x-local, ngrok-skip-browser-warning', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '600' }); return res.end(); }
  if (!['GET', 'POST'].includes(req.method)) return deny(res, 403);
  if (origin && !remoteOk && !LOCAL_ORIGINS.includes(origin)) return deny(res, 403);
  if (remoteOk) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Expose-Headers', 'X-Margin'); }
  try {
    u = new URL(req.url, 'http://x');
    const cd = (u.searchParams.get('prod_cd') || '').trim(), badCd = !cd || cd.length > 60 || /[\x00-\x1f]/.test(cd);
    // 원격 요청(ngrok 주소로 들어옴 · 프록시를 거침 · github.io 출처)은 /api/* 마다 접속 코드가 맞아야 한다
    const remote = (!!cfg.publicHost && req.headers.host === cfg.publicHost) || !!req.headers['x-forwarded-for'] || !!req.headers['cf-connecting-ip'];
    if ((remote || remoteOk) && u.pathname.startsWith('/api/') && !codeOk(req.headers['x-access-code'])) return deny(res, 401, 'ACCESS_CODE');
    if (u.pathname === '/api/health') { const q = BR.queue(); const st = status || { cms: 'unknown', sk: 'unknown' }; return json(res, { ok: true, queue: q.waiting + q.running + jobWaiting, cmsLogin: st.cms, skLogin: st.sk, version: VERSION }); }
    if (req.method === 'POST') { // 커스텀 헤더 요구: 다른 사이트에서 몰래 호출하지 못하게
      if (!['/api/bundle', '/api/setjob', '/api/promo', '/api/openlogin'].includes(u.pathname) || req.headers['x-local'] !== '1') return deny(res, 403);
      if (u.pathname === '/api/openlogin') { // 사람이 직접 로그인할 때: 서버 PC의 Aside 화면에 사이트를 연다
        const url = u.searchParams.get('site') === 'sk' ? cfg.sk + '/admin/products' : u.searchParams.get('site') === 'cms' ? cfg.cms + '/Code/ProdList' : null; if (!url) return deny(res, 403);
        return json(res, (await BR.openVisible(url)) ? { opened: true } : { error: 'ASIDE_FAILED' });
      }
      if (u.pathname === '/api/promo') { if (badCd) return json(res, { error: 'NOT_FOUND' }); return json(res, await serial(() => K.fillPrice(cd, u.searchParams.get('price')))); } // 입력만, 저장 안 함
      if (u.pathname === '/api/setjob') { if (job && job.state === 'running') return json(res, { error: 'BUSY' }); const o = u.searchParams.get('onsale'); const bn = (u.searchParams.get('brand_nm') || '').trim().slice(0, 60), brand = bn ? { nm: bn } : null; runSetJob(o === 'false' ? 'false' : o === 'all' ? 'all' : 'true', brand); return json(res, { started: true }); }
      if (badCd) return json(res, { error: 'NOT_FOUND' });
      return json(res, await bundle(cd, u.searchParams.get('submit') === '1')); // submit=1이 아니면 항상 시험 모드
    }
    if (['/', '/index.html', '/detail', '/oneclick', '/cms', '/admin', '/margin'].includes(u.pathname)) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(fs.readFileSync(path.join(__dirname, 'docs', 'index.html'))); } // github.io와 같은 파일
    if (u.pathname === '/api/setjob') return json(res, job ? { state: job.state, phase: job.phase, done: job.done, total: job.total, onSale: job.onSale, brand: job.brand, rows: job.state === 'done' ? job.rows : undefined, skCount: job.skCount, cmsCount: job.cmsCount, cmsCapped: job.cmsCapped, err: job.state === 'error' ? job.error : undefined } : { state: 'none' });
    if (u.pathname === '/api/brands') { const q = (u.searchParams.get('q') || '').trim().toLowerCase(); if (!q) return json(res, { rows: [] }); if (!brandCache || Date.now() - brandCache.at > 30 * 60 * 1000) { const b = await K.brands(); if (b.error) return json(res, b); brandCache = { at: Date.now(), rows: b.rows }; } return json(res, { rows: brandCache.rows.filter(n => n.toLowerCase().includes(q)).slice(0, 30).map(nm => ({ nm })) }); }
    if (u.pathname === '/api/costs') { const codes = (u.searchParams.get('codes') || '').split(',').map(s => s.trim()).filter(s => s && s.length <= 60 && !/[\x00-\x1f]/.test(s)); if (!codes.length) return json(res, { error: 'NOT_FOUND' }); return json(res, await C.costsBatch(codes)); }
    if (u.pathname === '/api/status') { // 홈 화면 로그인 체크리스트: 자동화 브라우저의 실제 로그인 상태 (15초 보관)
      if (!status || Date.now() - status.at > 15000) { const [a, b] = await Promise.all([C.loginOk().catch(() => ({ error: 'BROWSER' })), K.loginOk().catch(() => null)]); status = { at: Date.now(), cms: loginWord(a, true), sk: loginWord(b, 'ok') }; }
      return json(res, { cms: status.cms, sk: status.sk, at: status.at }); }
    if (u.pathname === '/api/margin') return json(res, badCd ? { error: 'NOT_FOUND' } : await margin(cd));
    if (u.pathname === '/api/thumb') {
      if (badCd) return json(res, { error: 'NOT_FOUND' });
      const t = await thumb(cd);
      if (t.error) return json(res, t);
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'X-Margin': String(t.margin) }); return res.end(t.webp);
    }
    if (u.pathname === '/api/config') return json(res, { registrant: cfg.registrant });
    if (u.pathname === '/api/products') return json(res, await C.list((u.searchParams.get('registrant') || '').slice(0, 300), parseInt(u.searchParams.get('page'), 10) || 1, u.searchParams.get('refresh') === '1', u.searchParams.get('more') === '1'));
    if (u.pathname === '/api/detail' || u.pathname === '/api/cmps') return json(res, badCd ? { error: 'NOT_FOUND' } : await C[u.pathname.slice(5)](cd));
    res.writeHead(404); res.end();
  } catch (e) { if (e && e.code === 'QUEUE_FULL') { if (!res.headersSent) json(res, { error: 'QUEUE_FULL' }); return; } console.error(e); if (!res.headersSent) json(res, { error: 'BROWSER' }); }
}).listen(cfg.port, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${cfg.port}  (Aside 백그라운드 모드 ${VERSION})`); // 비밀번호·접속 코드는 출력하지 않는다
});
