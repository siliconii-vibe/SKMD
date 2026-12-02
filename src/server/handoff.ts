import "server-only";
// 사용자 세션을 Aside 공간으로 옮기는 부분. Aside repl 의 page 에는 context()/cdp/addCookies 가 없어, 페이지 안에서 할 수 있는
// document.cookie 로만 쿠키를 심고 지운다 → httpOnly 쿠키는 옮길 수도(심기), 지울 수도 없다. 그런 사이트는 사용자별 Aside 작업이 불가능하다(HANDOFF_FAILED).
// 쿠키 값·토큰 값은 로그·응답·디스크(평문)에 남기지 않는다.
import { z } from "zod";
import { runInTab, isFail, type Space } from "./aside";
import { env } from "./env";
import { loadState } from "./session-store";
import type { SwapPort, SwapSite } from "./swap-core";

export type CookieMeta = { name: string; value: string; domain: string; path: string; expires: number; httpOnly: boolean; secure: boolean };

const siteHost = (site: SwapSite) => new URL(site === "cms" ? env.cms : env.sk).hostname;
const siteOrigin = (site: SwapSite) => (site === "cms" ? env.cms : env.sk) + "/";
const domainMatches = (cookieDomain: string, host: string) => { const d = cookieDomain.replace(/^\./, ""); return host === d || host.endsWith("." + d); };
export const siteCookies = (all: CookieMeta[], site: SwapSite) => all.filter((c) => domainMatches(c.domain, siteHost(site)));

const okSchema = z.object({ n: z.number() });
const stateSchema = z.object({ state: z.enum(["ok", "login", "error"]) });

/** Aside 공간이 그 사이트에 로그인돼 있는가 (탭 하나) */
async function asideState(space: Space, site: SwapSite, direct: boolean): Promise<"ok" | "login" | "error"> {
  const r = await runInTab({
    space, url: "about:blank", args: { site }, schema: stateSchema, title: "Aside 로그인 확인", direct,
    job: async (t, A) => {
      if (A.site === "cms") { const e = await cmsOpen(t, CMS + "/Code/ProdList"); return { state: e === null ? ("ok" as const) : e === "CMS_LOGIN_REQUIRED" ? ("login" as const) : ("error" as const) }; }
      await t.goto(BASE, { waitUntil: "domcontentloaded" });
      const st = await state(t, () => /상품 목록/.test(document.body.innerText));
      return { state: st === "ok" ? ("ok" as const) : st === "login" ? ("login" as const) : ("error" as const) };
    },
  });
  return isFail(r) ? "error" : r.state;
}
export { asideState };

/** 실제 Aside 에 연결된 교체 포트. 작업(inJob) 안에서만 쓴다(대기열을 다시 거치지 않는다). */
export function asidePort(space: Space): SwapPort {
  return {
    async clear(site) {
      // 사이트 도메인에서 보이는 쿠키를 모두 만료시킨다(경로·도메인 변형 포함). httpOnly 쿠키는 이 방법으로 지워지지 않는다.
      await runInTab({
        space, url: siteOrigin(site), args: { host: siteHost(site) }, schema: okSchema, title: "Aside 쿠키 지우기", direct: true,
        job: async (t, A) => ({ n: await t.evaluate((host: string) => {
          const names = document.cookie.split(";").map((c) => c.split("=")[0]?.trim() ?? "").filter(Boolean);
          const parts = host.split(".");
          const domains = ["", ...parts.map((_, i) => parts.slice(i).join(".")).filter((d) => d.includes(".")).flatMap((d) => [d, "." + d])];
          for (const n of names) for (const d of domains) document.cookie = n + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
          return names.length;
        }, A.host) }),
      });
    },
    async loggedIn(site) { return (await asideState(space, site, true)) === "ok"; },
    async apply(site, owner) {
      const mine = siteCookies(loadState(owner, site) ?? [], site);
      const plain = mine.filter((c) => !c.httpOnly);
      if (!plain.length) return false;
      const r = await runInTab({
        space, url: siteOrigin(site), args: { cookies: plain }, schema: okSchema, title: "세션 넣기", direct: true,
        job: async (t, A) => ({ n: await t.evaluate((list: { name: string; value: string; domain: string; path: string; expires: number; secure: boolean }[]) => {
          for (const c of list) {
            const exp = c.expires > 0 ? "; expires=" + new Date(c.expires * 1000).toUTCString() : "";
            document.cookie = c.name + "=" + c.value + "; path=" + c.path + (c.domain ? "; domain=" + c.domain.replace(/^\./, "") : "") + exp + (c.secure ? "; secure" : "");
          }
          return list.length;
        }, A.cookies) }),
      });
      return !isFail(r);
    },
  };
}
