// 구성상품 대표 이미지 → 1000x1000 webp 번들 썸네일 1장. 흰 배경 사진은 누끼, 연출 사진은 그대로 배치. 흰 배경·그림자 없음·여백 20px 이상. 원본 이미지에 없는 디자인·글자는 절대 추가하지 않는다(identity lock: 잘라내기·크기 조절·배치만).
const cfg = require('./config.json');
const { withPage } = require('./browser');
const mime = (b) => b.toString('hex', 0, 3) === 'ffd8ff' ? 'image/jpeg' : b.toString('hex', 0, 4) === '89504e47' ? 'image/png'
  : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
exports.mime = mime;
async function fetchImage(u) {
  const x = new URL(u);
  if (x.protocol !== 'https:' || x.hostname !== cfg.imageHost) throw new Error('허용되지 않은 이미지 주소');
  const r = await fetch(x, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  const b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || b.length > 15e6 || !mime(b)) throw new Error('이미지 다운로드');
  return b;
}
// 브라우저 안에서 실행되는 합성 함수 (외부 변수 사용 금지)
const draw = async (items) => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('이미지 해석')); i.src = src; });
  const cut = (img) => {
    const k = Math.min(3, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    const id = g.getImageData(0, 0, w, h), p = id.data, low = (i) => Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]);
    let e = 0, t = 0;
    for (let x = 0; x < w; x++) for (const y of [1, h - 2]) { t++; if (low(y * w + x) >= 250) e++; }
    for (let y = 0; y < h; y++) for (const x of [1, w - 2]) { t++; if (low(y * w + x) >= 250) e++; }
    if (e / t < 0.97) return { card: true, c, w, h };
    const lab = new Int32Array(w * h), st = [];
    const near = (i, f) => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < w * (h - 1)) f(i + w); };
    for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
    while (st.length) { const i = st.pop(); if (lab[i] || low(i) < 252) continue; lab[i] = -1; near(i, (j) => { if (!lab[j]) st.push(j); }); }
    // 배경(가장자리에서 이어진 흰색)만 지운다. 상품 원본에 있는 모든 덩어리(별도 구성품·원래 인쇄된 글자 등)는 그대로 둔다. 아주 작은 먼지만 제외.
    let n = 0, big = 0; const comp = [];
    for (let s = 0; s < w * h; s++) {
      if (lab[s]) continue;
      const id2 = ++n, q = [s]; lab[s] = id2; let a = 0;
      while (q.length) { const i = q.pop(); a++; near(i, (j) => { if (!lab[j]) { lab[j] = id2; q.push(j); } }); }
      comp[id2] = a; if (a > big) big = a;
    }
    if (big / (w * h) < 0.03) return { card: true, c, w, h };
    const keep = new Set(); comp.forEach((a, id2) => { if (a >= w * h * 0.0005) keep.add(id2); });
    let m = new Float32Array(w * h); for (let i = 0; i < w * h; i++) m[i] = keep.has(lab[i]) ? 1 : 0;
    for (let pass = 0; pass < 3; pass++) { const r = m.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x;
      r[i] = pass === 0 ? Math.min(m[i], m[i - 1], m[i + 1], m[i - w], m[i + w]) : (m[i] * 4 + m[i - 1] + m[i + 1] + m[i - w] + m[i + w]) / 8; } m = r; }
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; p[i * 4 + 3] = m[i] * 255; if (m[i] > 0.3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 - x0 < 40 || y1 - y0 < 40) { g.fillStyle = '#fff'; g.drawImage(img, 0, 0, w, h); return { card: true, c, w, h }; }
    g.putImageData(id, 0, 0);
    const o = mk(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0);
    return { card: false, c: o, w: o.width, h: o.height };
  };
  const cuts = []; const cache = new Map();
  for (const s of items) { if (!cache.has(s)) cache.set(s, cut(await load(s))); cuts.push(cache.get(s)); }
  // 최종 1000x1000px, 흰 배경(그림자·그라데이션 없음), 상하좌우 여백 20px 이상 → 2000px 작업 캔버스에서는 40px
  const N = 2000, M = 40, big = mk(N, N), g = big.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  const n = cuts.length, rows = n <= 3 ? 1 : n <= 6 ? 2 : 3, per = Math.ceil(n / rows), box = N - 2 * M, gap = N * 0.03, rowH = (box - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    const it = cuts.slice(r * per, (r + 1) * per); if (!it.length) continue;
    let hh = rowH;
    const net = it.reduce((a, c) => a + c.w / c.h * hh, 0), room = box - gap * (it.length - 1);
    if (net > room) hh *= room / net;
    const ws = it.map(c => c.w / c.h * hh);
    let x = (N - ws.reduce((a, b) => a + b, 0) - gap * (it.length - 1)) / 2;
    const y = M + (rowH + gap) * r + (rowH - hh) / 2;
    it.forEach((c, k) => { g.drawImage(c.c, x, y, ws[k], hh); x += ws[k] + gap; });
  }
  const f = mk(1000, 1000), fg = f.getContext('2d', { willReadFrequently: true }); fg.imageSmoothingQuality = 'high';
  fg.fillStyle = '#fff'; fg.fillRect(0, 0, 1000, 1000); fg.drawImage(big, 0, 0, 1000, 1000);
  // 실제 여백 측정: 흰색이 아닌 픽셀의 바깥 경계 (여백 = 가장 가까운 변까지의 거리)
  const px = fg.getImageData(0, 0, 1000, 1000).data; let l = 1000, tp = 1000, rr = 1000, b = 1000;
  for (let y = 0; y < 1000; y++) for (let x = 0; x < 1000; x++) { const i = (y * 1000 + x) * 4; if (Math.min(px[i], px[i + 1], px[i + 2]) < 245) { if (x < l) l = x; if (y < tp) tp = y; if (999 - x < rr) rr = 999 - x; if (999 - y < b) b = 999 - y; } }
  return { url: f.toDataURL('image/webp', 0.92), cards: cuts.filter(c => c.card).length, margin: Math.min(l, tp, rr, b) };
};
exports.draw = draw;
exports.expand = (items) => { // [{ url, qty }]
  let urls = items.flatMap(i => Array(i.qty).fill(i.url));
  if (urls.length > 9) urls = items.map(i => i.url); // 너무 많으면 종류별 1장
  if (!urls.length || urls.length > 9 || urls.some(u => !u)) throw new Error('이미지 개수');
  return urls;
};
exports.compose = async (items) => {
  const urls = exports.expand(items), map = new Map();
  for (const u of new Set(urls)) { const b = await fetchImage(u); map.set(u, `data:${mime(b)};base64,${b.toString('base64')}`); }
  // 합성은 Aside 백그라운드 탭(빈 페이지)의 캔버스에서 한다
  const r = await withPage(`async (t, A) => t.evaluate(${draw.toString()}, A)`, urls.map(u => map.get(u)));
  if (!r || r.error || !String(r.url || '').startsWith('data:image/webp')) throw new Error('webp 변환' + (r && r.error ? ' ' + r.error : ''));
  return { webp: Buffer.from(r.url.split(',')[1], 'base64'), cards: r.cards, margin: r.margin };
};
