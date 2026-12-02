// 브라우저(Aside 빈 탭) 안에서 실행되는 합성 함수 — 외부 변수·import 사용 금지 (문자열로 옮겨진다).
// 구성상품 대표 이미지 → 1000x1000 webp 번들 썸네일 1장. 흰 배경 사진은 누끼, 연출 사진은 그대로 배치.
// 흰 배경·그림자 없음·여백 20px 이상. 원본 이미지에 없는 디자인·글자는 절대 추가하지 않는다(identity lock: 잘라내기·크기 조절·배치만).
export type DrawResult = { url: string; cards: number; margin: number };

export const draw = async (items: string[]): Promise<DrawResult> => {
  const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("이미지 해석")); i.src = src; });
  type Cut = { card: boolean; c: HTMLCanvasElement; w: number; h: number };
  const cut = (img: HTMLImageElement): Cut => {
    const k = Math.min(3, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = mk(w, h), g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    const id = g.getImageData(0, 0, w, h), p = id.data, low = (i: number) => Math.min(p[i * 4] ?? 0, p[i * 4 + 1] ?? 0, p[i * 4 + 2] ?? 0);
    let e = 0, t = 0;
    for (let x = 0; x < w; x++) for (const y of [1, h - 2]) { t++; if (low(y * w + x) >= 250) e++; }
    for (let y = 0; y < h; y++) for (const x of [1, w - 2]) { t++; if (low(y * w + x) >= 250) e++; }
    if (e / t < 0.97) return { card: true, c, w, h };
    const lab = new Int32Array(w * h), st: number[] = [];
    const near = (i: number, f: (j: number) => void) => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < w * (h - 1)) f(i + w); };
    for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
    while (st.length) { const i = st.pop() as number; if (lab[i] || low(i) < 252) continue; lab[i] = -1; near(i, (j) => { if (!lab[j]) st.push(j); }); }
    // 배경(가장자리에서 이어진 흰색)만 지운다. 상품 원본에 있는 모든 덩어리(별도 구성품·원래 인쇄된 글자 등)는 그대로 둔다. 아주 작은 먼지만 제외.
    let n = 0, big = 0; const comp: number[] = [];
    for (let s = 0; s < w * h; s++) {
      if (lab[s]) continue;
      const id2 = ++n, q = [s]; lab[s] = id2; let a = 0;
      while (q.length) { const i = q.pop() as number; a++; near(i, (j) => { if (!lab[j]) { lab[j] = id2; q.push(j); } }); }
      comp[id2] = a; if (a > big) big = a;
    }
    if (big / (w * h) < 0.03) return { card: true, c, w, h };
    const keep = new Set<number>(); comp.forEach((a, id2) => { if (a >= w * h * 0.0005) keep.add(id2); });
    let m = new Float32Array(w * h); for (let i = 0; i < w * h; i++) m[i] = keep.has(lab[i] as number) ? 1 : 0;
    for (let pass = 0; pass < 3; pass++) {
      const r = m.slice();
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x, mi = m[i] as number, a = m[i - 1] as number, b = m[i + 1] as number, c1 = m[i - w] as number, d = m[i + w] as number;
        r[i] = pass === 0 ? Math.min(mi, a, b, c1, d) : (mi * 4 + a + b + c1 + d) / 8;
      }
      m = r;
    }
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, mv = m[i] as number; p[i * 4 + 3] = mv * 255; if (mv > 0.3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 - x0 < 40 || y1 - y0 < 40) { g.fillStyle = "#fff"; g.drawImage(img, 0, 0, w, h); return { card: true, c, w, h }; }
    g.putImageData(id, 0, 0);
    const o = mk(x1 - x0 + 1, y1 - y0 + 1); (o.getContext("2d") as CanvasRenderingContext2D).drawImage(c, -x0, -y0);
    return { card: false, c: o, w: o.width, h: o.height };
  };
  const cuts: Cut[] = []; const cache = new Map<string, Cut>();
  for (const s of items) { if (!cache.has(s)) cache.set(s, cut(await load(s))); cuts.push(cache.get(s) as Cut); }
  // 최종 1000x1000px, 흰 배경(그림자·그라데이션 없음), 상하좌우 여백 20px 이상 → 2000px 작업 캔버스에서는 40px
  const N = 2000, M = 40, big = mk(N, N), g = big.getContext("2d") as CanvasRenderingContext2D;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, N, N);
  const n = cuts.length, rows = n <= 3 ? 1 : n <= 6 ? 2 : 3, per = Math.ceil(n / rows), box = N - 2 * M, gap = N * 0.03, rowH = (box - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    const it = cuts.slice(r * per, (r + 1) * per); if (!it.length) continue;
    let hh = rowH;
    const net = it.reduce((a, c) => a + c.w / c.h * hh, 0), room = box - gap * (it.length - 1);
    if (net > room) hh *= room / net;
    const ws = it.map((c) => c.w / c.h * hh);
    let x = (N - ws.reduce((a, b) => a + b, 0) - gap * (it.length - 1)) / 2;
    const y = M + (rowH + gap) * r + (rowH - hh) / 2;
    it.forEach((c, k) => { const wk = ws[k] as number; g.drawImage(c.c, x, y, wk, hh); x += wk + gap; });
  }
  const f = mk(1000, 1000), fg = f.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D; fg.imageSmoothingQuality = "high";
  fg.fillStyle = "#fff"; fg.fillRect(0, 0, 1000, 1000); fg.drawImage(big, 0, 0, 1000, 1000);
  // 실제 여백 측정: 흰색이 아닌 픽셀의 바깥 경계 (여백 = 가장 가까운 변까지의 거리)
  const px = fg.getImageData(0, 0, 1000, 1000).data; let l = 1000, tp = 1000, rr = 1000, b = 1000;
  for (let y = 0; y < 1000; y++) for (let x = 0; x < 1000; x++) { const i = (y * 1000 + x) * 4; if (Math.min(px[i] ?? 255, px[i + 1] ?? 255, px[i + 2] ?? 255) < 245) { if (x < l) l = x; if (y < tp) tp = y; if (999 - x < rr) rr = 999 - x; if (999 - y < b) b = 999 - y; } }
  return { url: f.toDataURL("image/webp", 0.92), cards: cuts.filter((c) => c.card).length, margin: Math.min(l, tp, rr, b) };
};
