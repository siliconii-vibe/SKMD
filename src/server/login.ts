import "server-only";
// 로그인 여부 확인 · 로그인(사용자가 Playwright 창에서 직접) · 로그아웃 — 우리 시스템은 비밀번호를 받지 않는다.
// 사이트 구조는 로그아웃 상태에서 실제로 열어 확인했다 (README 의 "로그인 화면 조사" 참고):
//  - CMS: cms.siliconii.com/* 에 로그인 없이 들어가면 auth.siliconii.com/?sys_gbn=CSMS&rtn_url=… 로 이동한다.
//  - 스타일코리안: /admin/products 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼은 이메일·비밀번호 입력칸이 있다.
import { isFail, type Fail } from "./aside";
import { runAction } from "./catalog/runner";
import { clearPwTask, getPwTask, startPwLogin } from "./pw-login";
import { deleteState, hasStoredSession } from "./session-store";
import { setLogin, type Site, type Slot } from "./session";

/** 저장한 세션이 아직 유효한가 — 카탈로그 액션을 서버가 직접 보내 확인한다(브라우저 없음). */
async function probe(slot: Slot, site: Site): Promise<{ state: "ok" | "login" | "error"; note: string }> {
  if (!hasStoredSession(slot.key, site)) return { state: "login", note: "저장된 세션 없음" };
  const r = await runAction(slot.key, site === "cms" ? "cms.prod.cmps" : "sk.auth.me", site === "cms" ? { prod_cd: "__probe__" } : {});
  if (!isFail(r)) return { state: "ok", note: site === "cms" ? "CMS 요청이 저장한 세션으로 응답" : "스타일코리안 어드민 인증 확인됨" };
  if (r.error === "CMS_LOGIN_REQUIRED" || r.error === "SK_LOGIN_REQUIRED") return { state: "login", note: site === "sk" ? "스타일코리안 인증이 확인되지 않음(쿠키만으로는 401 — 브라우저 저장소 토큰 필요)" : "로그인 화면으로 이동/거절" };
  return { state: "error", note: r.detail ?? r.error };
}

export async function checkLogin(slot: Slot, sites: Site[]): Promise<Fail | null> {
  for (const site of sites) {
    const r = await probe(slot, site);
    slot.http[site] = { ok: r.state === "ok", note: r.note };
    setLogin(slot, site, r.state);
    if (r.state === "login") deleteState(slot.key, site);
  }
  return null;
}

/** 로그아웃: 저장된 로그인 세션을 지운다. (Aside 에는 작업 때만 세션이 들어가므로 따로 로그아웃할 것이 없다) */
export function logoutSite(slot: Slot, site: Site): void {
  deleteState(slot.key, site);
  delete slot.http[site];
  setLogin(slot, site, "login");
}

// ── 로그인: 비밀번호·2차 인증은 사용자가 Playwright(Chrome) 창에서 직접 한다. ──
// 로그인되면 세션(쿠키 + 브라우저 저장소)을 암호화해 저장한다. 이후 모든 요청은 서버가 그 세션으로 직접 보낸다(액션 카탈로그).
const WAIT_MS = 5 * 60_000;
export type LoginWait = { state: "waiting" | "ok" | "timeout" | "closed" | "none"; note?: string };

export async function beginLogin(slot: Slot, site: Site): Promise<{ started: true } | Fail> {
  await cancelLogin(slot, site);
  startPwLogin(slot, site);
  slot.pending[site] = { startedAt: Date.now() };
  return { started: true };
}

export async function cancelLogin(slot: Slot, site: Site): Promise<void> {
  if (!slot.pending[site]) return;
  delete slot.pending[site];
  await getPwTask(slot, site)?.cancel();
  clearPwTask(slot, site);
}

export async function pollLogin(slot: Slot, site: Site): Promise<LoginWait | Fail> {
  const p = slot.pending[site];
  if (!p) return { state: "none" };
  if (Date.now() - p.startedAt > WAIT_MS) { await cancelLogin(slot, site); return { state: "timeout" }; }
  const t = getPwTask(slot, site);
  if (!t || t.state === "cancelled") { delete slot.pending[site]; return { state: "closed" }; }
  if (t.state === "running" || t.state === "handoff") return { state: "waiting" };
  const note = t.note;
  delete slot.pending[site];
  clearPwTask(slot, site);
  if (t.state === "ok") return { state: "ok", ...(note ? { note } : {}) };
  return { state: "closed", ...(note ? { note } : {}) };
}
