// 브라우저 작업은 이 PC의 Aside에서 백그라운드 탭으로 한다 (aside repl --file - 한 번 = 작업 하나).
// 탭은 작업마다 openTab으로 열고 finally에서 closeTab으로 닫는다. 사용자가 보고 있는 탭은 건드리지 않는다.
// 모든 작업은 하나의 직렬 대기열을 거친다(서로 엉키지 않게). 로그인이 풀려 있으면 자동 로그인 후 한 번만 다시 시도한다.
// 되돌리기: browser-playwright.js (기존 Playwright 방식)
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
const cfg = require('./config.json');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const MARK = /@@RESULT@@([^\s@]*)@@END@@/g;
const LOG_DIR = path.join(__dirname, 'logs');

// 스크립트 안에서 쓰는 공용 도우미. 작업 함수는 toString()으로 옮겨지므로 바깥 변수 대신 이것과 인자(A)만 쓴다.
const PRELUDE = `
  const CMS = ${JSON.stringify(cfg.cms)}, SK = ${JSON.stringify(cfg.sk)}, BASE = SK + '/admin/products';
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const until = async (page, fn, arg, n = 60, gap = 300) => { for (let i = 0; i < n; i++) { try { const v = await page.evaluate(fn, arg); if (v) return v; } catch {} await sleep(gap); } return null; };
  const state = async (page, ready) => { for (let i = 0; i < 60; i++) { if (await until(page, () => /로그인이 필요합니다/.test(document.body.innerText), null, 1, 0)) return 'login'; if (await until(page, ready, null, 1)) return 'ok'; } return null; };
  const fail = (st) => ({ error: st === 'login' ? 'SK_LOGIN_REQUIRED' : 'SK_TIMEOUT' });
  const cmsOpen = async (page, url) => { await page.goto(url, { waitUntil: 'domcontentloaded' }); for (let i = 0; i < 40; i++) { if (!page.url().startsWith(CMS + '/')) return 'LOGIN_REQUIRED'; if (await until(page, () => document.readyState === 'complete' && !!window.jQuery && jQuery.active === 0, null, 1)) return null; } return 'TIMEOUT'; };
`;

function asideBin() { return cfg.asidePath || 'aside'; }
// 스크립트 한 개 실행 → 마지막 표식 줄의 JSON. 표식이 없으면 ASIDE_FAILED
function runScript(body, arg) {
  const script = `const __out = await (async () => {${PRELUDE}
    const A = JSON.parse(decodeURIComponent(${JSON.stringify(encodeURIComponent(JSON.stringify(arg ?? null)))}));
    const __f = (${body});
    let t = null;
    try { t = await openTab('about:blank'); return await __f(t, A); }
    catch (e) { try { await fs.mkdir('logs', { recursive: true }); await t.screenshot({ path: 'logs/fail-' + Date.now() + '.png' }); } catch {} return { error: 'ASIDE_ERROR', detail: String((e && e.message) || e).slice(0, 200) }; }
    finally { if (t) { try { await closeTab(t); } catch {} } }
  })();
  console.log('@@RESULT@@' + encodeURIComponent(JSON.stringify(__out === undefined ? null : __out)) + '@@END@@');`;
  return new Promise((resolve) => {
    const p = execFile(asideBin(), ['repl', '--file', '-'], { timeout: 130000, maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      const m = [...String(stdout).matchAll(MARK)].pop();
      if (m) { try { return resolve(JSON.parse(decodeURIComponent(m[1]))); } catch {} }
      const tail = String(stderr || stdout || '').trim().slice(-300);
      try { fs.mkdirSync(LOG_DIR, { recursive: true }); fs.appendFileSync(path.join(LOG_DIR, 'aside.log'), `${new Date().toISOString()} ASIDE_FAILED code=${err ? err.code : 0} ${tail.replace(/\s+/g, ' ')}\n`); } catch {}
      resolve({ error: 'ASIDE_FAILED', detail: tail.slice(-120) });
    });
    p.stdin.end(script);
  });
}

// ── 자동 로그인 ─────────────────────────────────────────────
// ID/PW는 config.json의 login.cms / login.sk에서만 읽고, 스크립트 인자로만 넘긴다(파일·로그에 남기지 않음).
const LOGIN_SRC = {
  cms: `async (t, A) => {
    await t.goto(A.back, { waitUntil: 'domcontentloaded' });
    if (await until(t, () => !!document.querySelector('input[name=uid]') && !!document.getElementById('pwd'), null, 30) == null) return t.url().startsWith(CMS + '/') ? 'ok' : 'manual';
    await t.evaluate(() => { const s = document.querySelector('select[name=sys_gbn]'); if (s && [...s.options].some(o => o.value === 'CSMS')) { s.value = 'CSMS'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    await t.locator('input[name=uid]').fill(A.id); await t.locator('#pwd').fill(A.pw); await t.locator('#login').click();
    const r = await until(t, () => location.hostname === 'cms.siliconii.com' ? 'ok' : /captcha|인증번호|OTP|2단계|보안문자/i.test(document.body.innerText) ? 'manual' : null, null, 50);
    if (r !== 'ok') return r || 'fail';
    await t.goto(A.back, { waitUntil: 'domcontentloaded' }); await sleep(800);
    return t.url().startsWith(CMS + '/') ? 'ok' : 'fail';
  }`,
  sk: `async (t, A) => {
    await t.goto(SK + '/login?returnUrl=/admin/products', { waitUntil: 'domcontentloaded' });
    if (await until(t, () => !!document.querySelector('form[name=loginForm] input[name=mb_id]'), null, 40) == null) return 'manual';
    await t.locator('form[name=loginForm] input[name=mb_id]').fill(A.id); await t.locator('form[name=loginForm] input[name=mb_password]').fill(A.pw);
    await t.locator('form[name=loginForm] button[type=submit]').click();
    const r = await until(t, () => !location.pathname.startsWith('/login') ? 'ok' : (/captcha|verification code|인증번호/i.test(document.body.innerText) || document.querySelector('iframe[src*=recaptcha]')) ? 'manual' : null, null, 50);
    if (r !== 'ok') return r || 'fail';
    await t.goto(BASE, { waitUntil: 'domcontentloaded' });
    const st = await state(t, () => /상품 목록/.test(document.body.innerText));
    return st === 'ok' ? 'ok' : 'fail';
  }`,
};
const loginState = { cms: { fails: 0, pauseUntil: 0 }, sk: { fails: 0, pauseUntil: 0 } };
async function login(site) {
  const c = (cfg.login || {})[site] || {}, s = loginState[site];
  if (!c.id || !c.pw) return 'LOGIN_MANUAL';
  if (Date.now() < s.pauseUntil) return 'LOGIN_MANUAL'; // 연속 3회 실패 → 10분간 멈춤(계정 잠금 방지)
  const r = await runScript(LOGIN_SRC[site], { id: c.id, pw: c.pw, back: cfg.cms + '/Code/ProdList' });
  if (r === 'ok') { s.fails = 0; return null; }
  if (r === 'manual') return 'LOGIN_MANUAL';
  if (++s.fails >= 3) { s.fails = 0; s.pauseUntil = Date.now() + 10 * 60 * 1000; }
  return 'LOGIN_FAILED';
}

// ── 직렬 대기열 ─────────────────────────────────────────────
// 로그인은 대기열 안에서만 일어나므로 동시에 두 번 시도되지 않는다.
const QMAX = 10; let chain = Promise.resolve(), waiting = 0, running = 0;
const queueFull = () => Object.assign(new Error('QUEUE_FULL'), { code: 'QUEUE_FULL' });
function enqueue(job) {
  if (waiting >= QMAX) return Promise.reject(queueFull());
  waiting++;
  const p = chain.then(async () => { waiting--; running++; try { return await job(); } finally { running--; } });
  chain = p.catch(() => {});
  return p;
}
const SITE = { LOGIN_REQUIRED: 'cms', SK_LOGIN_REQUIRED: 'sk' };
// 작업 하나: fn은 async (t, A) => ... (자기 완결형, toString으로 옮겨짐) 또는 그 소스 문자열
exports.withPage = (fn, arg) => enqueue(async () => {
  const src = typeof fn === 'function' ? fn.toString() : fn;
  let r = await runScript(src, arg);
  const site = r && SITE[r.error];
  if (site) { const e = await login(site); if (e) return { error: e }; r = await runScript(src, arg); if (r && SITE[r.error]) return { error: 'LOGIN_FAILED' }; }
  return r;
});
exports.queue = () => ({ waiting, running });
exports.sleep = sleep;
exports.queueFull = queueFull;
// 서버 PC의 Aside 화면에 사이트를 연다(사람이 직접 로그인할 때). 백그라운드 작업과 무관.
exports.openVisible = (url) => new Promise((resolve) => execFile(asideBin(), [url], { timeout: 30000, windowsHide: true }, (err) => resolve(!err)));
