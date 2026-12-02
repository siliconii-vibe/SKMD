// 구성상품들 → 번들 등록 값 계산
const num = (s) => { const n = Number(String(s ?? '').replace(/,/g, '')); return String(s ?? '').trim() !== '' && Number.isFinite(n) ? n : null; };
const strip = (n) => String(n).replace(/^\s*\[[^\]]*\]\s*/, '').trim();
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const same = (a) => a.every(x => x === a[0]);
const GIFT_CATEGORY = 'Skincare › Moisturizer › Special Gift Sets'; // 구성품 분류가 서로 다를 때
const PRODUCT_URL = 'https://www.stylekorean.com/product/';

exports.PRODUCT_URL = PRODUCT_URL;

// 상품명 표기 규칙: ea → EA(항상 대문자), 그 외는 Title Case. 이미 대문자인 고유명사(PDRN·브랜드 등)와 알려진 약어는 대문자 유지.
// 숫자 바로 뒤 단위·수량어(ml, g, colors, pads…)와 "(mini)"는 소문자 그대로 둔다. 한글 등은 건드리지 않는다.
const ACRONYMS = new Set(['pdrn', 'spf', 'pa', 'uv', 'aha', 'bha', 'pha', 'cc', 'bb', 'dna', 'rna', 'egf', 'ha', 'cica', 'sos', 'lha', 'ph', 'vc', 'led', 'diy', 'cica']);
ACRONYMS.delete('ph'); ACRONYMS.delete('cica'); // pH·Cica는 일반 표기 유지
const SMALL = new Set(['a', 'an', 'and', 'or', 'of', 'the', 'in', 'on', 'for', 'with', 'to', 'by', 'at']);
exports.formatName = (raw) => {
  const s = String(raw).replace(/\s+/g, ' ').trim();
  const letters = s.replace(/[^A-Za-z]/g, ''), allCaps = letters.length > 0 && letters === letters.toUpperCase();
  let first = true, afterNum = false, inBracketBrand = false, lastSep = '';
  return s.replace(/[A-Za-z0-9]+(?:'[A-Za-z]+)?|\[|\]|[^A-Za-z0-9\[\]]+/g, (t) => {
    if (t === '[') { inBracketBrand = true; return t; }
    if (t === ']') { inBracketBrand = false; first = false; return t; }
    if (!/^[A-Za-z0-9]/.test(t)) { if (!/^\s+$/.test(t)) afterNum = false; lastSep = t; return t; } // 공백만 있는 구분자는 "숫자 뒤" 상태를 유지
    const lower = t.toLowerCase();
    // 괄호 안 수량("(10 colors)", "(12 pads)")에서만 숫자 뒤 단어를 소문자로 둔다. "345 Relief Cream"의 345는 제품 번호
    const prevNum = afterNum; afterNum = /^\d+(\.\d+)?$/.test(t) && /\($/.test(lastSep); lastSep = '';
    if (/^\d/.test(t)) { // 50ml, 2ea, 12ea 같이 숫자로 시작하는 토큰: ea만 EA로
      const m = /^(\d+(?:\.\d+)?)([A-Za-z]+)$/.exec(t); first = false; if (m) afterNum = false; // 순수 숫자("10")는 뒤따르는 수량어(colors)를 위해 상태 유지
      return m ? m[1] + (m[2].toLowerCase() === 'ea' ? 'EA' : allCaps ? m[2].toLowerCase() : m[2]) : t;
    }
    if (lower === 'ea') { first = false; return 'EA'; }
    if (prevNum) { first = false; return lower === 'ea' ? 'EA' : t.toLowerCase() === t ? t : lower; } // 숫자 뒤 수량어는 소문자 (colors, pads, pcs)
    if (lower === 'mini' && !first) return t;
    const wasFirst = first; first = false;
    if (ACRONYMS.has(lower)) return t.toUpperCase();
    if (inBracketBrand) return t;
    if (!allCaps && /^[A-Z]{2,}$/.test(t)) return t; // 이미 대문자인 고유명사 유지
    if (!allCaps && /[a-z]/.test(t) && /[A-Z]/.test(t.slice(1))) return t; // McDonald·iPhone 같은 혼합 표기 유지
    if (!wasFirst && SMALL.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
};
// 제2규칙: CMS 이름(제1규칙)에 용량·입수량이 없을 때만 구성품 정보로 괄호를 덧붙인다. 구성품 용량을 다 찾지 못하면 아무것도 붙이지 않는다.
//  같은 종류(또는 종류를 모르면) → "(50ml+50ml)", 종류가 서로 다르면 → "(Serum 50ml + Serum 50ml + Cream 30ml)", 마스크/패드류 → 구성품별 입수량 "(4EA+4EA+4EA)" (합산하지 않고, 같은 구성품이 2개면 "5EA+5EA"처럼 반복)
const TYPES = ['serum', 'ampoule', 'cream', 'toner', 'essence', 'lotion', 'emulsion', 'cleanser', 'cleansing', 'mask', 'pad', 'patch', 'sunscreen', 'gel', 'mist', 'oil', 'balm', 'shampoo', 'conditioner', 'treatment', 'foam', 'scrub', 'peeling'];
const typeOf = (n) => { const s = n.toLowerCase(); let best = null; for (const t of TYPES) { const m = new RegExp('\\b' + t + 's?\\b').exec(s); if (m && (!best || m.index < best.i)) best = { t, i: m.index }; } return best ? (best.t === 'cleansing' ? 'Cleanser' : best.t[0].toUpperCase() + best.t.slice(1)) : ''; };
const volOf = (n) => { const m = /(\d+(?:\.\d+)?)\s*(ml|g|oz|l)\b/i.exec(n); return m ? m[1] + m[2].toLowerCase() : ''; };
const countOf = (n) => { const m = /(\d+)\s*(ea|pcs|sheets?|pads?|patch(?:es)?|매)/i.exec(n); return m ? Number(m[1]) : 0; };
exports.supplementName = (name, parts) => {
  if (exports.hasVolume(name)) return { name, added: false };
  const inf = parts.map(p => ({ n: p.sk.it_name || '', qty: p.qty, vol: volOf(p.sk.it_name || ''), type: typeOf(p.sk.it_name || ''), cnt: countOf(p.sk.it_name || '') }));
  const sheet = inf.every(i => i.cnt > 0 && (/^(Mask|Pad|Patch)$/.test(i.type) || !i.vol)); // 마스크·패드류, 또는 용량(ml·g) 없이 EA 단위만 있는 구성품
  if (sheet) return { name: `${name} (${inf.flatMap(i => Array(i.qty).fill(`${i.cnt}EA`)).join('+')})`, added: true }; // 구성품 기준: 4EA+4EA+4EA
  if (inf.some(i => !i.vol && !i.cnt)) return { name, added: false, reason: '구성품에서 용량을 찾지 못했습니다' };
  // 용량(ml·g)과 EA가 섞이면 종류를 붙인다: (Toner 100ml + Mask 4EA). EA 구성품은 개수만큼 반복(Mask 4EA + Mask 4EA)
  const mixed = inf.some(i => !i.vol), labeled = mixed || (inf.every(i => i.type) && new Set(inf.map(i => i.type)).size > 1);
  const lab = (i) => (labeled && i.type ? i.type + ' ' : '');
  const parts2 = inf.flatMap(i => Array(i.qty).fill(lab(i) + (i.vol || i.cnt + 'EA'))); // 같은 구성품이 여러 개면 개수만큼 반복: (200ml+200ml)
  return { name: `${name} (${parts2.join(labeled ? ' + ' : '+')})`, added: true };
};
// 용량(ml·g·oz·ea 등)이 이름에 있는지
exports.hasVolume = (n) => /\d\s*(ml|g|oz|l|ea|pads?|pcs|sheets?)\b/i.test(n);

// 번들 재고 산정 (SK-WH 가용재고 + 최근 14일 온라인 판매수량 기준. 프로모션은 보통 7일이라 14일이면 충분)
//  1) 구성품마다 최근 14일 판매량이 한꺼번에 나간다고 보고 가용재고에서 먼저 뺀다 (DEMAND_BUFFER로 배수 조절, 현재 1배)
//  2) 남은 수량 ÷ 세트당 구성 수량 = 그 구성품이 받쳐줄 수 있는 세트 수, 그중 가장 작은 값이 기준
//  3) 기준의 80%만 재고로 입력(내림). 단, 원래 가용재고 기준 세트 수의 80%를 넘을 수 없다.
const DEMAND_BUFFER = 1, SAFETY = 0.8;
exports.stock = (parts, info) => {
  const warn = [], rows = parts.map(p => {
    const i = info[p.code] || { avail: 0, salesRecent: 0 }, avail = Math.max(0, Number(i.avail) || 0), sales = Math.max(0, Number(i.salesRecent) || 0);
    const reserve = Math.ceil(sales * DEMAND_BUFFER), net = Math.max(0, avail - reserve);
    return { code: p.code, qty: p.qty, avail, sales, reserve, net, rawSets: Math.floor(avail / p.qty), netSets: Math.floor(net / p.qty) };
  });
  const low = rows.reduce((a, b) => (b.netSets < a.netSets ? b : a)), rawMin = Math.min(...rows.map(r => r.rawSets));
  const qty = Math.max(0, Math.min(Math.floor(low.netSets * SAFETY), Math.floor(rawMin * SAFETY)));
  if (qty === 0) warn.push(`재고를 0으로 입력합니다. 기준 구성품 ${low.code}: 가용재고 ${low.avail}, 최근 14일 판매 ${low.sales}.`);
  return { qty, cap: rawMin, by: low.code, rows, warn };
};
exports.build = (cd, parts) => { // parts: [{ qty, weight(CMS), sk }]
  const warn = [];
  const sum = (f) => { let t = 0; for (const p of parts) { const v = f(p); if (v === null) return ''; t += v * p.qty; } return Math.round(t * 1000) / 1000; };
  const brands = parts.map(p => p.sk.brandIdx);
  const brand = same(brands.map(b => b.toLowerCase())) ? brands[0] : 'STYLEKOREAN';
  const weight = sum(p => num(p.sk.s2_weight) ?? num(p.weight)), measure = sum(p => num(p.sk.s2_prod_measure));
  if (weight === '') warn.push('무게가 없는 구성상품이 있어 무게를 비웠습니다.');
  if (measure === '') warn.push('부피중량이 없는 구성상품이 있어 부피중량을 비웠습니다.');
  const price = sum(p => num(p.sk.it_price)), cust = sum(p => num(p.sk.it_cust_price));
  if (cust === '') warn.push('시중가를 계산하지 못했습니다. (할인율 0% 등록에는 시중가가 필요합니다)');
  const stock = '', sellable = ''; // 재고는 exports.stock() 에서 CMS 기준으로 따로 산정
  // 상품분류: 구성품이 모두 같으면 그 분류, 다르면 고정 분류
  const category = same(parts.map(p => p.sk.ca_id3)) ? parts[0].sk.ca_id3 : GIFT_CATEGORY;
  for (const [k, l] of [['hs_code', 'HS Code'], ['hts_code', 'HTS Code']]) if (!same(parts.map(p => p.sk[k]))) warn.push(`${l}가 달라 첫 상품 값을 썼습니다.`);
  const text = (k) => parts.filter(p => p.sk[k]).map(p => (parts.length > 1 ? `**${strip(p.sk.it_name)}**\n` : '') + p.sk[k]).join('\n\n');
  // 상품설명 최상단: 전체 구성품과 각 상품 링크 (링크는 스타일코리안 상품 IT ID 기준)
  const links = parts.map(p => ({ id: String(p.sk.it_id || '').trim(), name: p.sk.it_name }));
  const bad = links.find(l => !/^\d+$/.test(l.id));
  if (bad) return { warn, brand, stock, sellable, category, desc: '', linkError: bad.name, fields: {} };
  const head = '<p><strong>This Bundle Includes:</strong></p>' + parts.map((p, i) => `<p>${esc(links[i].name)}${p.qty > 1 ? ` (x${p.qty})` : ''} → <a href="${PRODUCT_URL}${links[i].id}">Learn More</a></p>`).join('');
  return { warn, brand, stock, sellable, category, links: links.map(l => PRODUCT_URL + l.id),
    desc: head + parts.map(p => p.sk.desc).join(''),
    fields: { s2_product_code: cd, s2_weight: weight, s2_prod_measure: measure, hs_code: parts[0].sk.hs_code, hts_code: parts[0].sk.hts_code,
      specifications: text('specifications'), how_to_use: text('how_to_use'), key_ingredients: text('key_ingredients'), ingredients: text('ingredients'),
      it_price: cust, it_cust_price: cust, it_stock_qty: stock } }; // 할인율 0%: 판매가를 시중가(구성품 시중가 합)와 같게 등록한다
};
