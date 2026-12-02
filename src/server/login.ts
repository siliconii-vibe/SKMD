import "server-only";
// 로그인 여부 확인 · 로그인 · 로그아웃 · 직접 로그인 화면 열기 (Aside · CMS · 스타일코리안)
// 사이트 구조는 로그아웃 상태에서 실제로 열어 확인했다 (docs 가 아니라 README 의 "로그인 화면 조사" 참고):
//  - CMS: cms.siliconii.com/* 에 로그인 없이 들어가면 auth.siliconii.com/?sys_gbn=CSMS&rtn_url=… 로 튕긴다. 폼: input[name=uid] · #pwd · #login(button). 캡차·2단계 없음(로그인 화면 기준).
//  - 스타일코리안: /admin/products 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼: form[name=loginForm] input[name=mb_id](이메일) · input[name=mb_password] · button[type=submit]. 캡차 요소 없음(로그인 화면 기준).
import { z } from "zod";
import { enqueue, isFail, openVisibleTab, runInTab, type Fail, type Space } from "./aside";
import { env, SK_BASE } from "./env";
import { setLogin, type Site, type SiteState, type Slot } from "./session";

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

const LOGIN_OK = z.enum(["ok", "manual", "fail", "form"]);
export type LoginOutcome = z.infer<typeof LOGIN_OK>;

type LoginArgs = { site: Site; id: string; pw: string; probe: boolean };

/**
 * 사이트에 로그인한다. 비밀번호는 이 호출의 인자로만 쓰고 바로 버린다(파일·로그에 남기지 않는다).
 * probe=true 이면 로그인 폼 입력칸이 있는지만 확인한다(입력·제출 안 함).
 */
async function loginJob(space: Space, a: LoginArgs): Promise<LoginOutcome | Fail> {
  const r = await runInTab<LoginArgs, { r: LoginOutcome }>({
    space, url: "about:blank", args: a, secret: true, title: "로그인",
    schema: z.object({ r: LOGIN_OK }),
    job: async (t, A) => {
      if (A.site === "cms") {
        await t.goto(CMS + "/Code/ProdList", { waitUntil: "domcontentloaded" });
        const hasForm = await until(t, () => !!document.querySelector("input[name=uid]") && !!document.getElementById("pwd"), null, 30);
        if (hasForm == null) return { r: t.url().startsWith(CMS + "/") ? "ok" : "manual" }; // 이미 로그인돼 있거나 예상 밖 화면
        if (A.probe) return { r: "form" };
        await t.evaluate(() => { const s = document.querySelector<HTMLSelectElement>("select[name=sys_gbn]"); if (s && [...s.options].some((o) => o.value === "CSMS")) { s.value = "CSMS"; s.dispatchEvent(new Event("change", { bubbles: true })); } });
        await t.locator("input[name=uid]").fill(A.id);
        await t.locator("#pwd").fill(A.pw);
        await t.locator("#login").click();
        const r = await until(t, () => (location.hostname === "cms.siliconii.com" ? "ok" : /captcha|인증번호|OTP|2단계|보안문자/i.test(document.body.innerText) ? "manual" : null), null, 50);
        if (r !== "ok") return { r: r === "manual" ? "manual" : "fail" };
        await t.goto(CMS + "/Code/ProdList", { waitUntil: "domcontentloaded" });
        await sleep(800);
        return { r: t.url().startsWith(CMS + "/") ? "ok" : "fail" };
      }
      await t.goto(SK + "/login?returnUrl=/admin/products", { waitUntil: "domcontentloaded" });
      const hasForm = await until(t, () => !!document.querySelector("form[name=loginForm] input[name=mb_id]"), null, 40);
      if (hasForm == null) return { r: "manual" };
      if (A.probe) return { r: "form" };
      await t.locator("form[name=loginForm] input[name=mb_id]").fill(A.id);
      await t.locator("form[name=loginForm] input[name=mb_password]").fill(A.pw);
      await t.locator("form[name=loginForm] button[type=submit]").click();
      const r = await until(t, () => (!location.pathname.startsWith("/login") ? "ok" : /captcha|verification code|인증번호/i.test(document.body.innerText) || document.querySelector("iframe[src*=recaptcha]") ? "manual" : null), null, 50);
      if (r !== "ok") return { r: r === "manual" ? "manual" : "fail" };
      await t.goto(BASE, { waitUntil: "domcontentloaded" });
      const st = await state(t, () => /상품 목록/.test(document.body.innerText));
      return { r: st === "ok" ? "ok" : "fail" };
    },
  });
  return isFail(r) ? r : r.r;
}

const failures = new Map<string, { n: number; pauseUntil: number }>();

/** 로그인: 연속 3회 실패 → 10분간 멈춤(계정 잠금 방지). 성공하면 화면에 표시할 사용자 표시(입력한 아이디)만 돌려준다. */
export async function loginSite(slot: Slot, sessionHash: string, site: Site, id: string, pw: string): Promise<{ user: string } | Fail> {
  const fk = sessionHash + "|" + site;
  const f = failures.get(fk) ?? { n: 0, pauseUntil: 0 };
  if (Date.now() < f.pauseUntil) return { error: "LOGIN_MANUAL" };
  const r = await loginJob(slot.space, { site, id, pw, probe: false });
  if (typeof r !== "string") return r;
  if (r === "ok") {
    failures.delete(fk);
    setLogin(slot, site, "ok", id);
    return { user: id };
  }
  if (r === "manual") return { error: "LOGIN_MANUAL" };
  f.n++;
  if (f.n >= 3) { f.n = 0; f.pauseUntil = Date.now() + 10 * 60_000; }
  failures.set(fk, f);
  return { error: "LOGIN_FAILED" };
}

/** 로그인 화면 구조만 확인한다(입력·제출 없음). 시험·점검용. */
export async function probeLoginForm(space: Space, site: Site): Promise<LoginOutcome | Fail> {
  return loginJob(space, { site, id: "", pw: "", probe: true });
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

/** 사용자가 서버 PC 앞에서 직접 로그인할 수 있게, 그 사용자의 공간에 로그인 화면 탭을 띄운다 (캡차·2단계 인증 대비). */
export async function openLoginTab(slot: Slot, site: Site): Promise<boolean> {
  const url = site === "sk" ? SK_BASE : env.cms + "/Code/ProdList";
  const r = await enqueue(() => openVisibleTab(slot.space, url));
  return r === true;
}

export type { SiteState };
