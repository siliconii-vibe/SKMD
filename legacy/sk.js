// StyleKorean 어드민: 구성상품 읽기 → 새 상품 폼 채우기 → (요청한 경우에만) 등록
// Aside 백그라운드 탭에서 실행한다. withPage에 넘기는 함수는 문자열로 옮겨지므로 바깥 변수 대신 인자(A)와 공용 도우미(BASE·until·state·fail·sleep)만 쓴다.
const { withPage } = require('./browser');

// SKU가 정확히 일치하는 행
exports.find = (code) => withPage(async (t, A) => {
  await t.goto(BASE + '?q=' + encodeURIComponent(A.code) + '&isOnSale=all', { waitUntil: 'domcontentloaded' });
  const st = await state(t, () => /상품 목록\s*\(\s*[\d,]+\s*건/.test(document.body.innerText));
  if (st !== 'ok') return fail(st);
  let prev = '', same = 0;
  for (let i = 0; i < 40 && same < 6; i++) {
    const s = await t.evaluate(() => document.querySelector('main').innerText);
    same = s === prev ? same + 1 : 0; prev = s; await sleep(300);
  }
  if (same < 6) return { error: 'SK_TIMEOUT' };
  return { rows: await t.evaluate((v) => [...document.querySelectorAll('tr')].filter(r => [...r.querySelectorAll('button')].some(b => b.textContent.trim() === v)).map(r => {
    const a = [...r.querySelectorAll('a')].find(x => /\/admin\/products\/\d+\/edit/.test(x.getAttribute('href') || ''));
    const m = [...r.querySelectorAll('td')].map(c => /^([\d,]+)\/([\d,]+)$/.exec(c.innerText.replace(/\s+/g, ''))).find(Boolean) || /([\d,]+)\s*\/\s*([\d,]+)/.exec(r.innerText);
    return { id: a ? a.getAttribute('href').match(/\d+/)[0] : null, avail: m ? Number(m[1].replace(/,/g, '')) : null };
  }), A.code) };
}, { code });

// 구성상품 1개 읽기 (저장하지 않음)
exports.read = async (code) => {
  const f = await exports.find(code);
  if (f.error) return f;
  if (f.rows.length !== 1 || !f.rows[0].id) return { error: f.rows.length > 1 ? 'SK_MANY' : 'SK_NONE' };
  const o = await withPage(async (t, A) => {
    await t.goto(`${BASE}/${A.id}/edit`, { waitUntil: 'domcontentloaded' });
    const st = await state(t, () => !!document.getElementById('s2_product_code'));
    if (st !== 'ok') return fail(st);
    const ok = await until(t, (v) => { const c = document.getElementById('s2_product_code'), n = document.getElementById('it_name'), e = document.querySelector('.tiptap'); return !!(c && c.value === v && n && n.value && e && e.editor); }, A.code);
    if (!ok) return { error: 'SK_TIMEOUT' };
    await sleep(1500);
    return t.evaluate(() => {
      const v = (k) => { const e = document.getElementById(k); return e ? (e.tagName === 'BUTTON' ? e.textContent : e.value).trim() : ''; }, o = {};
      ['it_id','it_stock_qty','ca_id3','s2_product_code','s2_weight','s2_prod_measure','brandIdx','it_name','hs_code','hts_code','specifications','how_to_use','key_ingredients','ingredients','it_price','it_cust_price'].forEach(k => o[k] = v(k));
      o.desc = document.querySelector('.tiptap').editor.getHTML();
      const im = [...document.querySelectorAll('main img')].find(i => !i.closest('.tiptap') && /\/gl\/data\/item\//.test(i.src));
      o.thumb = im ? im.src : '';
      return o;
    });
  }, { id: f.rows[0].id, code });
  if (o.error) return o;
  return { ...o, it_id: o.it_id || f.rows[0].id, avail: f.rows[0].avail };
};

// 새 상품 폼을 채운다. submit이 true일 때만 "등록"을 한 번 누른다.
// 백그라운드 탭이라 작업이 끝나면 탭을 닫고, 채운 값 요약(form)을 돌려준다.
exports.create = (d, submit) => withPage(async (t, A) => {
  const d = A.d;
  await t.goto(BASE + '/new', { waitUntil: 'domcontentloaded' });
  const st = await state(t, () => { const e = document.querySelector('.tiptap'); return !!(document.getElementById('s2_product_code') && e && e.editor); });
  if (st !== 'ok') return fail(st);
  await sleep(1500);
  const bad = [];
  const pick = async (id, name) => {
    // 사이트가 직전 분류·브랜드를 기억해 채워둔다. 같은 값을 다시 누르면 해제되므로 건너뛴다.
    const cur = () => t.evaluate((i) => document.getElementById(i).textContent.trim(), id);
    if (await cur() === name) return true;
    for (let k = 0; k < 3; k++) {
      if (!await until(t, () => document.querySelectorAll('[role=option]').length === 0, null, 10)) { await t.keyboard.press('Escape'); await sleep(500); }
      await t.locator('#' + id).click();
      const hit = await until(t, (n) => { const o = [...document.querySelectorAll('[role=option]')].find(x => x.textContent.trim() === n); if (!o) return false; o.scrollIntoView(); o.click(); return true; }, name, 15);
      if (hit) return !!(await until(t, (a) => document.getElementById(a[0]).textContent.trim() === a[1], [id, name], 10));
      await t.keyboard.press('Escape');
    }
    return false;
  };
  if (!await pick('ca_id3', d.category)) bad.push('상품분류');
  if (!await pick('brandIdx', d.brand)) bad.push('브랜드');
  // 라벨에 가장 가까운 스위치 하나를 찾아 원하는 상태로 맞춘다
  const sw = (label, on) => t.evaluate(([label, on]) => {
    let n = [...document.querySelectorAll('main label')].find(x => x.textContent.trim() === label), s = null;
    for (let i = 0; i < 4 && n && !s; i++) { n = n.parentElement; const all = n ? n.querySelectorAll('[role=switch]') : []; if (all.length === 1) s = all[0]; else if (all.length > 1) break; }
    if (!s) return null;
    if (on !== null && (s.getAttribute('aria-checked') === 'true') !== on) s.click();
    return s.getAttribute('aria-checked');
  }, [label, on]);
  for (const [l, on] of [['판매', false], ['노출', false], ['재고 수기 관리', true]]) { await sw(l, on); await sleep(400); if (await sw(l, null) !== String(on)) bad.push(l + ' 스위치'); }
  for (const [k, v] of Object.entries(d.fields)) {
    if (v === '' || v == null) continue;
    try { await t.locator('#' + k).fill(String(v)); } catch { bad.push(k); }
  }
  await t.evaluate((h) => { document.querySelector('.tiptap').editor.commands.setContent(h, true); }, d.desc);
  await sleep(800);
  const got = await t.evaluate((ks) => { const o = {}; ks.forEach(k => o[k] = (document.getElementById(k) || {}).value); o.desc = document.querySelector('.tiptap').editor.getHTML(); return o; }, Object.keys(d.fields));
  for (const [k, v] of Object.entries(d.fields)) if (v !== '' && v != null && got[k] !== String(v)) bad.push(k);
  const cnt = (h) => (h.match(/<(img|iframe)/g) || []).length;
  if (cnt(got.desc) !== cnt(d.desc)) bad.push('상품설명');
  // 상품설명 최상단의 구성품 링크가 에디터에 그대로 들어갔는지 확인 (링크가 빠지면 등록하지 않는다)
  const hrefs = [...got.desc.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
  if (!(d.links || []).every(u => hrefs.includes(u))) bad.push('상품설명 링크');
  // 상품설명을 전부 입력했으면 에디터 전체 선택(Ctrl+A) 후 툴바의 "가운데 정렬"을 누른다
  const center = async () => {
    await t.evaluate(() => { document.querySelector('.tiptap').editor.commands.focus('end'); });
    await t.keyboard.press('Control+A');
    const found = await t.evaluate(() => { document.querySelectorAll('[data-bm-center]').forEach(x => x.removeAttribute('data-bm-center')); let n = document.querySelector('.tiptap'); while (n) { const b = n.querySelector && n.querySelector('button[aria-label="가운데 정렬"]'); if (b) { b.setAttribute('data-bm-center', '1'); return true; } n = n.parentElement; } return false; });
    if (!found) return { ok: false, info: '가운데 정렬 버튼 없음' };
    await t.locator('[data-bm-center]').click();
    await sleep(500);
    return t.evaluate(() => { const bl = document.querySelector('.tiptap').editor.getJSON().content.filter(n => ['paragraph', 'heading'].includes(n.type)), c = bl.filter(n => n.attrs && n.attrs.textAlign === 'center').length; return { ok: bl.length > 0 && c === bl.length, info: `${c}/${bl.length}개 정렬됨` }; });
  };
  let ce = await center();
  if (!ce.ok) { await sleep(800); ce = await center(); } // 한 번 더: 선택이 풀린 경우를 대비
  if (!ce.ok) bad.push('상품설명 가운데 정렬(' + ce.info + ')');
  // 번들 썸네일: 이미지 영역의 "여러 장 추가" 입력에 올리고 미리보기를 확인
  const imgCount = () => t.evaluate(() => [...document.querySelectorAll('main img')].filter(i => !i.closest('.tiptap')).length);
  if (await imgCount() !== 0) bad.push('이미지 영역이 비어 있지 않음');
  else {
    const h = await t.evaluate(() => { const x = [...document.querySelectorAll('main input[type=file]')].find(x => x.multiple && x.closest('[class*="space-y-2"]')); if (x) x.setAttribute('data-bm-thumb', '1'); return !!x; });
    if (h) await t.locator('[data-bm-thumb]').setInputFiles([{ name: 'bundle-' + d.fields.s2_product_code.replace(/[^\w-]/g, '_') + '.webp', mimeType: 'image/webp', buffer: Buffer.from(A.thumb, 'base64') }]); // Aside는 배열로 받는다
    const ok = h && await until(t, () => { const m = [...document.querySelectorAll('main img')].filter(i => !i.closest('.tiptap')); return m.length === 1 && m[0].complete && m[0].naturalWidth > 0; }, null, 80);
    if (!ok) bad.push('번들 썸네일');
  }
  if (bad.length) return { error: 'SK_FILL', detail: [...new Set(bad)].join(', ') };
  // 등록 직전 화면의 실제 상태를 다시 읽어 함께 돌려준다: 판매 OFF·노출 OFF·수기재고 ON·재고 = 적정재고
  const form = { sale: await sw('판매', null), show: await sw('노출', null), manual: await sw('재고 수기 관리', null), stock: got.it_stock_qty, price: got.it_price, cust: got.it_cust_price, name: got.it_name, sku: got.s2_product_code, centered: ce.info };
  if (form.sale !== 'false' || form.show !== 'false' || form.manual !== 'true') return { error: 'SK_FILL', detail: '판매·노출·수기재고 상태' };
  if (!form.price || form.price !== form.cust) return { error: 'SK_FILL', detail: '할인율 0%(판매가=시중가)' };
  if (A.submit !== true) return { dry: true, descImgs: cnt(got.desc), form };
  const hit = await t.evaluate(() => { const b = [...document.querySelectorAll('main button')].filter(x => x.textContent.trim() === '등록'); if (b.length !== 1 || b[0].disabled) return false; b[0].click(); return true; });
  if (!hit) return { error: 'SK_FILL', detail: '등록 버튼' };
  await until(t, () => !/\/admin\/products\/new/.test(location.pathname), null, 150);
  return { clicked: true, form };
}, { d: { ...d, thumb: undefined }, thumb: Buffer.from(d.thumb || []).toString('base64'), submit: submit === true });

// 스타일코리안 어드민 상품 목록에서 "수기관리 Y"인 상품을 전부 읽는다 (읽기 전용).
// onSale: 'true'(판매중 Y) | 'false'(판매중 N) | 'all'(둘 다). 100개씩 페이지를 넘기며 SKU·이름·판매가·시중가·수기재고를 모은다.
// Aside 한 번 실행 제한(120초) 때문에 페이지를 PER장씩 나눠 읽는다.
const PER = 8;
const listPages = (o) => withPage(async (t, A) => {
  const qs = (p) => `?limit=100&isManualStock=true&isOnSale=${A.onSale}` + (A.q ? `&q=${encodeURIComponent(A.q)}` + (A.field ? `&searchField=${A.field}` : '') : '') + (p > 1 ? `&page=${p}` : '');
  const parse = () => t.evaluate(() => {
    const won = (s) => { const m = /₩\s*([\d,]+)/g, a = []; let x; while ((x = m.exec(s))) a.push(Number(x[1].replace(/,/g, ''))); return a; };
    return [...document.querySelectorAll('table tbody tr')].map(r => {
      const sku = [...r.querySelectorAll('button')].map(b => b.textContent.trim()).find(x => /^[A-Za-z0-9][A-Za-z0-9_.\-]{2,}$/.test(x) && !/^\d+$/.test(x));
      const cells = [...r.querySelectorAll('td')].map(c => c.innerText.replace(/\s+/g, ' ').trim()), pr = cells.map(won).find(a => a.length >= 1) || [], st = cells.map(c => /^([\d,]+)\s*\/\s*([\d,]+)$/.exec(c)).find(Boolean);
      const a = [...r.querySelectorAll('a')].find(x => /\/admin\/products\/\d+\/edit/.test(x.getAttribute('href') || ''));
      return sku ? { sku, name: (cells[1] || '').replace(sku, '').replace(/(\s+TD)?\s+\d{9,}\s*$/, '').trim(), price: pr[0] ?? null, msrp: pr[1] ?? null, stock: st ? Number(st[2].replace(/,/g, '')) : null, id: a ? a.getAttribute('href').match(/\d+/)[0] : null } : null;
    }).filter(Boolean);
  });
  const load = async (p) => {
    for (let k = 0; k < 2; k++) {
      await t.goto(BASE + qs(p), { waitUntil: 'domcontentloaded' });
      const st = await state(t, () => /상품 목록\s*\(\s*[\d,]+\s*건/.test(document.body.innerText));
      if (st === 'login') return { error: 'SK_LOGIN_REQUIRED' };
      let prev = '', same = 0;
      for (let i = 0; i < 40 && same < 3; i++) { const s = await t.evaluate(() => (document.querySelector('main') || {}).innerText || ''); same = s === prev ? same + 1 : 0; prev = s; await sleep(250); }
      const total = await t.evaluate(() => { const m = /상품 목록\s*\(\s*([\d,]+)\s*건/.exec(document.body.innerText); return m ? Number(m[1].replace(/,/g, '')) : null; });
      if (total != null && same >= 3) return { total, rows: await parse() };
    }
    return { error: 'SK_TIMEOUT' };
  };
  const out = { rows: [], total: null };
  for (let p = A.from; p <= A.to; p++) { const r = await load(p); if (r.error) return r; out.total = r.total; out.rows.push(...r.rows); if (p === A.from && A.to > Math.ceil(r.total / 100)) A.to = Math.max(A.from, Math.ceil(r.total / 100)); }
  return out;
}, o);
exports.listManual = async (onSale, progress, q, field) => {
  const first = await listPages({ onSale, q, field, from: 1, to: 1 }); if (first.error) return first;
  const pages = Math.max(1, Math.ceil(first.total / 100)), all = new Map(first.rows.map(r => [r.sku, r]));
  if (progress) progress(1, pages);
  for (let p = 2; p <= pages; p += PER) {
    const to = Math.min(pages, p + PER - 1), r = await listPages({ onSale, q, field, from: p, to }); if (r.error) return r;
    r.rows.forEach(x => all.set(x.sku, x)); if (progress) progress(to, pages);
  }
  return { rows: [...all.values()], total: first.total };
};

// 스타일코리안의 브랜드 목록 (상품 등록 화면의 브랜드 선택 목록과 같다). 읽기 전용.
exports.brands = () => withPage(async (t) => {
  await t.goto(BASE + '/new', { waitUntil: 'domcontentloaded' });
  const st = await state(t, () => !!document.getElementById('brandIdx')); if (st !== 'ok') return fail(st);
  await sleep(1500); await t.locator('#brandIdx').click(); await sleep(1200);
  const names = await t.evaluate(() => [...document.querySelectorAll('[role=option]')].map(o => o.textContent.trim()).filter(Boolean));
  await t.keyboard.press('Escape');
  return names.length ? { rows: [...new Set(names)].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })) } : { error: 'SK_TIMEOUT' };
});
// 프로모션가(판매가)를 스타일코리안 상품 수정 화면에 "입력만" 해 본다. 저장 버튼은 절대 누르지 않고, 백그라운드 탭은 닫는다(저장되지 않음).
exports.fillPrice = async (code, price) => {
  const n = Math.round(Number(price)); if (!(n > 0 && n < 100000000)) return { error: 'NOT_FOUND' };
  const f = await exports.find(code); if (f.error) return f;
  if (f.rows.length !== 1 || !f.rows[0].id) return { error: f.rows.length > 1 ? 'SK_MANY' : 'SK_NONE' };
  const r = await withPage(async (t, A) => {
    await t.goto(`${BASE}/${A.id}/edit`, { waitUntil: 'domcontentloaded' });
    const st = await state(t, () => !!document.getElementById('s2_product_code')); if (st !== 'ok') return fail(st);
    const ok = await until(t, (v) => { const c = document.getElementById('s2_product_code'), p = document.getElementById('it_price'); return !!(c && c.value === v && p); }, A.code);
    if (!ok) return { error: 'SK_TIMEOUT' };
    await sleep(1500);
    const before = await t.evaluate(() => document.getElementById('it_price').value);
    await t.locator('#it_price').fill(String(A.n)); await sleep(500);
    const after = await t.evaluate(() => document.getElementById('it_price').value);
    if (after !== String(A.n)) return { error: 'SK_FILL', detail: '판매가' };
    return { before, after };
  }, { id: f.rows[0].id, code, n });
  if (r.error) return r;
  return { id: f.rows[0].id, before: r.before, after: r.after, saved: false };
};
// 스타일코리안 어드민 로그인 여부: 'ok' | { error } (로그아웃 상태면 자동 로그인을 한 번 시도한 결과)
exports.loginOk = () => withPage(async (t) => { await t.goto(BASE, { waitUntil: 'domcontentloaded' }); const st = await state(t, () => /상품 목록/.test(document.body.innerText)); return st === 'ok' ? 'ok' : fail(st); });
