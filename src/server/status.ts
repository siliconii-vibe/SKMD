import "server-only";
// 운영자 상태: Aside(CLI 계정 + 브라우저 연결) · CMS · 스타일코리안 로그인. 15초 보관한다.
//  - CMS: 로그인 없이 cms 주소에 들어가면 auth.siliconii.com 으로 이동한다 → 이동하면 로그인 필요.
//  - 스타일코리안: 어드민 HTML 은 로그아웃이어도 200 이고 화면 JS 가 "로그인이 필요합니다"를 그린다 → Aside 탭으로 화면을 그린 뒤
//    '로그인이 필요합니다' 문구(로그인 필요) 또는 '상품 목록 (N건)'(로그인됨)을 본다. 그릴 때까지 기다려 오판하지 않는다.
// 긴 작업이 돌고 있으면 새 탭을 열지 않고 마지막 확인 값을 쓴다(작업 도중 로그인이 풀리면 그 작업이 해당 오류로 끝나며 값을 고친다).
import { z } from "zod";
import { isBusy, isFail, runInTab } from "./aside";
import { runAside } from "./aside-cli";
import { launchAsideApp } from "./aside-launch";
import { env, SK_BASE } from "./env";
import { parseAside, type AsideInfo } from "@/shared/rules/aside-status";

export type Site = "cms" | "sk";
export type SiteState = "ok" | "login" | "error" | "check";
export type OperatorStatus = { aside: AsideInfo; cms: SiteState; sk: SiteState; at: number; busy: boolean };

const TTL = 15_000;
type Store = { aside: AsideInfo & { at: number }; cms: { s: SiteState; at: number }; sk: { s: SiteState; at: number }; pending: Promise<unknown> | null };
const g = globalThis as unknown as { __bmStatus?: Store };
const S: Store = (g.__bmStatus ??= { aside: { state: "down", detail: "아직 확인하지 않았습니다.", at: 0 }, cms: { s: "check", at: 0 }, sk: { s: "check", at: 0 }, pending: null });

const OK_TTL = 120_000; // 로그인됨은 2분 믿는다 (작업 도중 로그인이 풀리면 그 작업이 로그인 오류로 끝나며 바로 고친다)
const fresh = (at: number, ok = false) => Date.now() - at < (ok ? OK_TTL : TTL);

async function checkAside(): Promise<void> {
  const st = await runAside(["account", "status"]);
  const pr = st.code === 0 ? await runAside(["host", "profiles"]) : null;
  const r = parseAside(st, pr, env.asideProfile);
  S.aside = { ...r, at: Date.now() };
}

const siteSchema = z.object({ cms: z.enum(["ok", "login", "error"]).optional(), sk: z.enum(["ok", "login", "error"]).optional() });

async function checkSites(sites: Site[]): Promise<void> {
  const r = await runInTab({
    url: "about:blank", args: { cms: sites.includes("cms"), sk: sites.includes("sk") }, schema: siteSchema, title: "로그인 확인",
    job: async (t, A) => {
      const out: { cms?: "ok" | "login" | "error"; sk?: "ok" | "login" | "error" } = {};
      if (A.cms) {
        const e = await cmsOpen(t, CMS + "/Code/ProdList");
        out.cms = e === null ? "ok" : e === "CMS_LOGIN_REQUIRED" ? "login" : "error";
      }
      if (A.sk) {
        await t.goto(BASE, { waitUntil: "domcontentloaded" });
        // 로그인 안내 문구도, 로그인 후 화면('상품 목록 (N건)')도 없으면 아직 안 그려진 것 → 계속 기다린다. 비밀번호 입력칸이 보이면 로그인 필요.
        const st = await state(t, () => /상품 목록\s*\(\s*[\d,]+\s*건/.test(document.body.innerText) && !document.querySelector('input[type="password"]'));
        out.sk = st === "ok" ? "ok" : st === "login" ? "login" : "error";
      }
      return out;
    },
  });
  const now = Date.now();
  for (const s of sites) S[s] = { s: isFail(r) ? "error" : (r[s] ?? "error"), at: now };
}

/** 현재 상태. force 이면 보관값을 무시한다. 확인은 한 번에 하나만 돈다. */
export async function getStatus(o: { force?: boolean; sites?: Site[] } = {}): Promise<OperatorStatus> {
  const want: Site[] = o.sites ?? ["cms", "sk"];
  if (S.pending) { await S.pending.catch(() => undefined); if (!o.force) return snapshot(); }
  const run = (async () => {
    if (o.force || !fresh(S.aside.at)) await checkAside();
    if (S.aside.state === "ok" && !isBusy()) {
      const stale = want.filter((s) => o.force || !fresh(S[s].at, S[s].s === "ok"));
      if (stale.length) await checkSites(stale);
    }
    if (S.aside.state !== "ok") for (const s of want) S[s] = { s: "check", at: 0 };
  })();
  S.pending = run;
  try { await run; } finally { S.pending = null; }
  return snapshot();
}

const snapshot = (): OperatorStatus => ({ aside: S.aside, cms: S.cms.s, sk: S.sk.s, at: Math.max(S.aside.at, S.cms.at, S.sk.at), busy: isBusy() });

/** 작업 도중 로그인 오류가 나면 보관값을 바로 고친다 / 성공하면 로그인됨으로 */
export function markSite(site: Site, state: SiteState): void { S[site] = { s: state, at: Date.now() }; }

/** 로그인 화면을 서버 PC 의 Aside 창에 눈에 보이게 연다. 운영자가 2차 인증까지 직접 한다. */
export async function openLogin(site: Site): Promise<boolean> {
  S[site] = { s: "check", at: 0 };
  // Aside 자동화(repl) 탭은 운영자 화면에 보이지 않는다 → 앱에 주소를 넘겨 운영자가 보는 창의 새 탭으로 연다
  return (await launchAsideApp(process.platform, site === "sk" ? SK_BASE : env.cms + "/Code/ProdList")) === "launched";
}

