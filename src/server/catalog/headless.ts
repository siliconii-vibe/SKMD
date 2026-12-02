import "server-only";
// 화면 JS 가 꼭 필요한 읽기 단계만: 사용자의 저장 세션(쿠키·localStorage)을 넣은 헤드리스 Chrome(playwright-core)에서 실행한다.
// Aside·관리자 세션을 쓰지 않는다. 쓰기 요청(GET/HEAD 외)은 전송 전에 차단한다.
import { chromium } from "playwright-core";
import type { Fail } from "../aside";
import { loadStoredState } from "../session-store";

export async function runHeadless<R>(key: string, site: "cms" | "sk", url: string, arg: string, fn: (arg: string) => R | Promise<R>): Promise<R | Fail> {
  const st = loadStoredState(key, site);
  if (!st) return { error: site === "cms" ? "CMS_LOGIN_REQUIRED" : "SK_LOGIN_REQUIRED" };
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const ctx = await browser.newContext({ storageState: { cookies: st.cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path, expires: c.expires, httpOnly: c.httpOnly, secure: c.secure, sameSite: "Lax" as const })), origins: st.origins.map((o) => ({ origin: o.origin, localStorage: o.localStorage })) } });
    await ctx.route("**/*", async (route) => { const m = route.request().method(); if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") await route.abort(); else await route.continue(); });
    const page = await ctx.newPage();
    await page.addInitScript("window.__name = (f) => f"); // 개발 도구(tsx) 변환 보조
    await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    const host = new URL(url).hostname;
    if (new URL(page.url()).hostname !== host) return { error: site === "cms" ? "CMS_LOGIN_REQUIRED" : "SK_LOGIN_REQUIRED" }; // 로그인 화면으로 이동
    return await page.evaluate(fn, arg);
  } catch (e) {
    return { error: "TIMEOUT", detail: (e instanceof Error ? e.message : String(e)).split("\n")[0]?.slice(0, 100) ?? "" };
  } finally {
    await browser?.close().catch(() => undefined);
  }
}

/** 사이트 로그인이 필요 없는 빈 페이지에서 계산만 한다(썸네일 합성의 캔버스). 사용자 세션은 쓰지 않는다. */
export async function runBlankPage<A, R>(arg: A, fn: (arg: A) => R | Promise<R>): Promise<R | Fail> {
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await (await browser.newContext()).newPage();
    await page.addInitScript("window.__name = (f) => f");
    return await page.evaluate(fn as (a: unknown) => R | Promise<R>, arg as unknown);
  } catch (e) {
    return { error: "THUMB", detail: (e instanceof Error ? e.message : String(e)).split("\n")[0]?.slice(0, 100) ?? "" };
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
