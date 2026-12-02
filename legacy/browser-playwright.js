// 설치된 Chrome/Edge를 전용 프로필(./profile)로 띄운다. 로그인은 사람이 직접 한다.
const path = require('path');
const { chromium } = require('playwright-core');
const cfg = require('./config.json');
let ctx = null, starting = null;
async function launch() {
  let last;
  for (const channel of cfg.channels) {
    try {
      const c = await chromium.launchPersistentContext(path.join(__dirname, 'profile'), { channel, headless: false, viewport: null });
      c.setDefaultTimeout(15000);
      c.on('close', () => { ctx = null; });
      return c;
    } catch (e) { last = e; }
  }
  throw last;
}
exports.context = async () => {
  if (ctx) return ctx;
  starting ||= launch().then(c => { ctx = c; return c; }).finally(() => { starting = null; });
  return starting;
};
// 잠깐 쓰는 탭: 끝나면 닫는다
exports.withPage = async (fn) => {
  const p = await (await exports.context()).newPage();
  try { return await fn(p); } finally { await p.close().catch(() => {}); }
};
exports.sleep = (ms) => new Promise(r => setTimeout(r, ms));
// 조건이 참이 될 때까지 대기 (못 되면 null). 직렬화 가능한 값만 반환할 것
exports.until = async (page, fn, arg, n = 60, gap = 300) => {
  for (let i = 0; i < n; i++) {
    try { const v = await page.evaluate(fn, arg); if (v) return v; } catch {}
    await exports.sleep(gap);
  }
  return null;
};
