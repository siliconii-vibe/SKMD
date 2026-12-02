// 외부 접속 없이 계산 규칙만 점검
const assert = require('assert'), B = require('./bundle'), T = require('./thumb');
const sk = (b, o = {}) => ({ brandIdx: b, ca_id3: 'C', s2_weight: '80', s2_prod_measure: '10', it_name: `[${b}] Item ${o.n || 1}`, hs_code: '1', hts_code: '1', specifications: 's', how_to_use: '', key_ingredients: '', ingredients: '', it_price: '100', it_cust_price: '110', desc: '<p>d</p>', avail: 33, ...o });
let r = B.build('T', [{ qty: 2, weight: 1, sk: sk('A') }, { qty: 1, weight: 83, sk: sk('A', { n: 2, s2_weight: '', it_price: '50', it_cust_price: '60', avail: 40 }) }]);
assert.deepStrictEqual([r.brand, r.fields.s2_weight, r.fields.s2_prod_measure, r.fields.it_price, r.fields.it_cust_price, r.stock, r.sellable], ['A', 243, 30, 250, 280, 73, 16]);
assert(r.desc.startsWith('<h2>Item 1 (2EA)</h2><h2>Item 2</h2><p>d</p>'));
assert(r.warn.some(w => w.includes('16개')));
r = B.build('T', [{ qty: 1, sk: sk('A') }, { qty: 1, sk: sk('B', { hs_code: '2', ca_id3: 'D', s2_prod_measure: '' }) }]);
assert.strictEqual(r.brand, 'STYLEKOREAN'); assert.strictEqual(r.fields.s2_prod_measure, '');
assert(r.category === 'C' && r.fields.hs_code === '1' && r.warn.some(w => w.startsWith('HS Code')) && r.warn.some(w => w.includes('분류')));
assert.strictEqual(B.fallbackName('A', [{ qty: 1, sk: sk('A') }, { qty: 2, sk: sk('A', { n: 2 }) }]), '[A] Item 1 + Item 2 (2EA) Set');
assert.strictEqual(T.expand([{ url: 'a', qty: 2 }, { url: 'b', qty: 1 }]).length, 3);
assert.strictEqual(T.expand([{ url: 'a', qty: 9 }, { url: 'b', qty: 9 }]).length, 2);
assert.strictEqual(T.mime(Buffer.from('<html>aaaaaaaa')), null);
console.log('CHECK_OK');
