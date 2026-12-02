import "server-only";
// 로그인만 Playwright(설치된 Chrome 창)로 한다. 사용자가 그 창에서 로그인·2차 인증을 마치면 세션을 암호화해 저장하고 창을 닫는다.
// 작업(조회·입력·등록)은 계속 Aside 에서 백그라운드로 한다. 비밀번호·쿠키 값은 우리 코드가 보지 않거나(비밀번호) 메모리에서 바로 버린다(쿠키).
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { env, SK_BASE } from "./env";
import { checkLogin } from "./login";
import { saveState, type CookieMeta, type StoredState } from "./session-store";
import type { Site, Slot } from "./session";

type PwState = "running" | "handoff" | "ok" | "failed" | "cancelled";
export type PwTask = { state: PwState; note?: string; cancel: () => Promise<void> };
const tasks = ((globalThis as unknown as { __bmPw?: Map<string, PwTask> }).__bmPw ??= new Map<string, PwTask>());
const key = (slot: Slot, site: Site) => `${slot.key}:${site}`;
export const getPwTask = (slot: Slot, site: Site): PwTask | undefined => tasks.get(key(slot, site));
export const clearPwTask = (slot: Slot, site: Site): void => { tasks.delete(key(slot, site)); };

const LOGIN_WAIT_MS = 5 * 60_000;
type ChainStep = { host: string; path: string; paramNames: string[] };

export type LoginRun = { chain: ChainStep[]; cookies: CookieMeta[]; state: StoredState };

/** 로그인 창을 열고 로그인 완료까지 기다린 뒤 쿠키·SSO 주소를 돌려준다. 시험 스크립트(probe)와 앱이 함께 쓴다. */
export async function playwrightLogin(site: Site, opt: { signal: { cancelled: boolean }; onBrowser?: (b: Browser) => void; onLoggedIn?: (page: Page) => Promise<void> }): Promise<LoginRun | null> {
  const browser = await chromium.launch({ channel: "chrome", headless: false });
  opt.onBrowser?.(browser);
  try {
    const context: BrowserContext = await browser.newContext({ viewport: null });
    const page: Page = await context.newPage();
    const chain: ChainStep[] = [];
    const cmsHost = new URL(env.cms).hostname;
    page.on("framenavigated", (f) => { if (f === page.mainFrame()) { try { const u = new URL(f.url()); chain.push({ host: u.hostname, path: u.pathname, paramNames: [...u.searchParams.keys()] }); } catch { /* about:blank 등 */ } } });
    let skAuthOk = false; // 어드민 화면이 스스로 부르는 인증 확인 API가 200이면 로그인 완료
    page.on("response", (r) => { if (site === "sk" && /\/admin\/auth\/me(\?|$)/.test(new URL(r.url()).pathname + "?") && r.status() === 200) skAuthOk = true; });
    await page.goto(site === "cms" ? env.cms + "/Code/ProdList" : SK_BASE, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    await page.bringToFront().catch(() => undefined);
    const t0 = Date.now();
    for (;;) {
      if (opt.signal.cancelled || Date.now() - t0 > LOGIN_WAIT_MS || page.isClosed()) return null;
      try {
        const u = new URL(page.url());
        if (site === "cms") { if (u.hostname === cmsHost) break; }
        else if (skAuthOk) break;
        else if (u.pathname.startsWith("/admin")) {
          // 화면 JS가 그리기 전에는 본문이 비어 있어 '로그인 안내 없음'만으로는 로그인으로 오판한다 → 로그인 후에만 보이는 '상품 목록' + 비밀번호 칸 없음을 함께 본다
          const seen = await page.evaluate(() => ({ text: document.body.innerText, pw: !!document.querySelector('input[type="password"]') })).catch(() => ({ text: "", pw: true }));
          if (/상품 목록/.test(seen.text) && !/로그인이 필요합니다/.test(seen.text) && !seen.pw) break;
        }
      } catch { /* 이동 중 */ }
      await new Promise((r) => setTimeout(r, 1000));
    }
    await new Promise((r) => setTimeout(r, 800));
    await opt.onLoggedIn?.(page);
    const raw = await context.cookies();
    const cookies: CookieMeta[] = raw.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path, expires: c.expires, httpOnly: c.httpOnly, secure: c.secure }));
    // 사이트가 토큰을 브라우저 저장소에 두는 경우를 위해 localStorage/sessionStorage 도 함께 저장한다
    const ss = await context.storageState();
    const session = await page.evaluate(() => Object.entries(sessionStorage).map(([name, value]) => ({ name, value }))).catch(() => [] as { name: string; value: string }[]);
    const origins = ss.origins.map((o) => ({ origin: o.origin, localStorage: o.localStorage, ...(new URL(page.url()).origin === o.origin ? { sessionStorage: session } : {}) }));
    return { chain, cookies, state: { cookies, origins } };
  } finally {
    await browser.close().catch(() => undefined);
  }
}

/** 앱 흐름: 로그인 → 세션 암호화 저장 → 서버 요청으로 유효 확인. */
export function startPwLogin(slot: Slot, site: Site): void {
  const signal = { cancelled: false };
  let browser: Browser | null = null;
  const task: PwTask = { state: "running", cancel: async () => { signal.cancelled = true; task.state = "cancelled"; await browser?.close().catch(() => undefined); } };
  tasks.set(key(slot, site), task);
  void (async () => {
    try {
      const run = await playwrightLogin(site, { signal, onBrowser: (b) => { browser = b; } });
      if (!run) { if (task.state !== "cancelled") { task.state = "failed"; task.note = "로그인 창에서 로그인이 확인되지 않았습니다"; } return; }
      task.state = "handoff";
      saveState(slot.key, site, run.state); // 암호화해 저장 (비밀번호는 저장하지 않는다)
      run.cookies.length = 0;
      await checkLogin(slot, [site]); // 저장한 세션이 서버 요청으로 통하는지 확인
      if (slot.login[site].state !== "ok") { task.state = "failed"; task.note = `로그인했지만 저장한 세션이 서버 요청으로 확인되지 않았습니다 (${slot.http[site]?.note ?? ""})`; return; }
      task.state = "ok";
      task.note = "로그인됨";
    } catch (e) {
      task.state = "failed";
      task.note = "로그인 창을 열지 못했습니다: " + (e instanceof Error ? e.message.split("\n")[0]?.slice(0, 120) : "알 수 없는 오류");
    }
  })();
}
