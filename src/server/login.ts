import "server-only";
// 로그인 여부 확인 · 로그인(브라우저에서 사용자가 직접) · 로그아웃 — 우리 시스템은 비밀번호를 받지 않는다
// 사이트 구조는 로그아웃 상태에서 실제로 열어 확인했다 (docs 가 아니라 README 의 "로그인 화면 조사" 참고):
//  - CMS: cms.siliconii.com/* 에 로그인 없이 들어가면 auth.siliconii.com/?sys_gbn=CSMS&rtn_url=… 로 튕긴다. 
//  - 스타일코리안: /admin/products 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼은 이메일·비밀번호 입력칸이 있다.
import { z } from "zod";
import { inspectLoginTab, isFail, runInTab, type Fail } from "./aside";
import { presentLogin } from "./present-login";
import { env, SK_BASE } from "./env";
import { setLogin, type Site, type Slot } from "./session";

const statusSchema = z.object({ cms: z.enum(["ok", "login", "error"]).optional(), sk: z.enum(["ok", "login", "error"]).optional() });
type StatusArgs = { cms: boolean; sk: boolean };

/** 로그인 여부를 사이트에서 직접 본다 (탭 하나). 결과를 슬롯에 15초 보관한다. */
export async function checkLogin(slot: Slot, sites: Site[]): Promise<Fail | null> {
  const r = await runInTab<StatusArgs, z.infer<typeof statusSchema>>({
    space: slot.space,
    url: "about:blank",
    args: { cms: sites.includes("cms"), sk: sites.includes("sk") },
    schema: statusSchema,
    title: "로그인 확인",
    job: async (t, A) => {
      const out: { cms?: "ok" | "login" | "error"; sk?: "ok" | "login" | "error" } = {};
      if (A.cms) {
        const e = await cmsOpen(t, CMS + "/Code/ProdList");
        out.cms = e === null ? "ok" : e === "CMS_LOGIN_REQUIRED" ? "login" : "error";
      }
      if (A.sk) {
        await t.goto(BASE, { waitUntil: "domcontentloaded" });
        const st = await state(t, () => /상품 목록/.test(document.body.innerText));
        out.sk = st === "ok" ? "ok" : st === "login" ? "login" : "error";
      }
      return out;
    },
  });
  if (isFail(r)) return r;
  if (r.cms) setLogin(slot, "cms", r.cms);
  if (r.sk) setLogin(slot, "sk", r.sk);
  return null;
}

const outSchema = z.object({ out: z.boolean() });

/** 사이트 로그아웃: 로그아웃 링크·버튼을 눌러 보고, 로그인 화면으로 돌아갔는지 다시 확인한다. */
export async function logoutSite(slot: Slot, site: Site): Promise<Fail | null> {
  const r = await runInTab<{ site: Site }, z.infer<typeof outSchema>>({
    space: slot.space, url: "about:blank", args: { site }, title: "로그아웃", schema: outSchema,
    job: async (t, A) => {
      const open = A.site === "cms" ? CMS + "/Code/ProdList" : BASE;
      if (A.site === "cms") { const e = await cmsOpen(t, open); if (e === "CMS_LOGIN_REQUIRED") return { out: true }; }
      else { await t.goto(open, { waitUntil: "domcontentloaded" }); const st = await state(t, () => /상품 목록/.test(document.body.innerText)); if (st === "login") return { out: true }; }
      // 로그아웃으로 보이는 링크·버튼을 찾는다
      const target = await t.evaluate(() => {
        const els = [...document.querySelectorAll<HTMLElement>("a,button,[onclick]")];
        const hit = els.find((e) => /^\s*(로그아웃|log\s?out|sign\s?out)\s*$/i.test((e.innerText || e.textContent || "").trim()) || /logout|signout/i.test(e.getAttribute("href") || ""));
        if (!hit) return null;
        hit.setAttribute("data-bm-logout", "1");
        return { href: hit.getAttribute("href") || "" };
      });
      if (!target) return { out: false };
      await t.locator("[data-bm-logout]").click();
      await sleep(2500);
      // 다시 열어 로그인 화면으로 가는지 확인
      if (A.site === "cms") { const e = await cmsOpen(t, open); return { out: e === "CMS_LOGIN_REQUIRED" }; }
      await t.goto(open, { waitUntil: "domcontentloaded" });
      const st = await state(t, () => /상품 목록/.test(document.body.innerText));
      return { out: st === "login" };
    },
  });
  if (isFail(r)) return r;
  setLogin(slot, site, r.out ? "login" : "ok");
  return r.out ? null : { error: "LOGOUT_FAILED" };
}


// ── 로그인: 비밀번호·2차 인증은 사용자가 Aside 브라우저 탭에서 직접 한다. 서버는 그 탭이 로그인되면 확인만 한다. ──
const WAIT_MS = 5 * 60_000;
export type LoginWait = { state: "waiting" | "ok" | "timeout" | "closed" | "none" };

/** 그 사용자 공간에 로그인 화면 탭을 눈에 보이게 열어 둔다. 이미 열어 둔 탭이 있으면 닫고 다시 연다. */
export async function beginLogin(slot: Slot, site: Site): Promise<{ started: true } | Fail> {
  await endLogin(slot, site, true);
  const url = site === "sk" ? SK_BASE : env.cms + "/Code/ProdList"; // 로그인 안 돼 있으면 각각 SSO·로그인 화면으로 이동한다
  const r = await presentLogin(slot, site, url);
  if (isFail(r)) return r;
  slot.pending[site] = { id: r.id, startedAt: Date.now() };
  return { started: true };
}

async function endLogin(slot: Slot, site: Site, close: boolean): Promise<void> {
  const p = slot.pending[site];
  if (!p) return;
  delete slot.pending[site];
  if (close) await inspectLoginTab(slot.space, p.id, true);
}

/** 사용자가 [취소]를 눌렀을 때: 탭을 닫는다. */
export async function cancelLogin(slot: Slot, site: Site): Promise<void> {
  await endLogin(slot, site, true);
}

/** 로그인 탭을 살펴본다: 로그인된 것으로 보이면 사이트 로그인 상태를 다시 확인한 뒤 탭을 닫고 로그인됨으로 기록한다. */
export async function pollLogin(slot: Slot, site: Site): Promise<LoginWait | Fail> {
  const p = slot.pending[site];
  if (!p) return { state: "none" };
  if (Date.now() - p.startedAt > WAIT_MS) { await endLogin(slot, site, true); return { state: "timeout" }; }
  const t = await inspectLoginTab(slot.space, p.id, false);
  if (isFail(t)) return t;
  if (t.gone) { await endLogin(slot, site, false); return { state: "closed" }; }
  const looksIn = site === "cms" ? new URL(t.url).hostname === new URL(env.cms).hostname : new URL(t.url).pathname.startsWith("/admin") && !/로그인이 필요합니다/.test(t.text);
  if (!looksIn) return { state: "waiting" };
  const f = await checkLogin(slot, [site]); // 기존 로그인 판별로 한 번 더 확인
  if (f) return f;
  if (slot.login[site].state !== "ok") return { state: "waiting" };
  // 계정 정보(표시 이름·아이디)를 읽는 위치는 로그인된 화면을 직접 확인하기 전에는 알 수 없어, 지금은 읽지 않고 "로그인됨"만 기록한다.
  await endLogin(slot, site, true);
  return { state: "ok" };
}
