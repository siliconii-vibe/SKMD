import "server-only";
// 로그인 여부 확인 · 로그인(사용자가 Playwright 창에서 직접) · 로그아웃 — 우리 시스템은 비밀번호를 받지 않는다.
// 사이트 구조는 로그아웃 상태에서 실제로 열어 확인했다 (README 의 "로그인 화면 조사" 참고):
//  - CMS: cms.siliconii.com/* 에 로그인 없이 들어가면 auth.siliconii.com/?sys_gbn=CSMS&rtn_url=… 로 이동한다.
//  - 스타일코리안: /admin/products 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼은 이메일·비밀번호 입력칸이 있다.
import { enqueue, type Fail } from "./aside";
import { env } from "./env";
import { asideState } from "./handoff";
import { probeHttp } from "./http-session";
import { clearPwTask, getPwTask, startPwLogin } from "./pw-login";
import { deleteState } from "./session-store";
import { setLogin, type Site, type Slot } from "./session";

/**
 * 로그인 여부 확인. 사용자 세션은 우리 암호화 저장소에 있으므로 서버 HTTP 요청으로 유효성을 본다(브라우저 없음).
 * 개발 모드(운영자 세션)만 Aside 에서 직접 본다.
 */
export async function checkLogin(slot: Slot, sites: Site[]): Promise<Fail | null> {
  for (const site of sites) {
    if (env.devOperator) {
      const st = await enqueue(() => asideState(slot.space, site, true));
      if (typeof st !== "string") return st;
      setLogin(slot, site, st);
      continue;
    }
    const r = await probeHttp(slot, site);
    slot.http[site] = { ok: r.state === "ok", note: r.note };
    setLogin(slot, site, r.state);
    if (r.state === "login") deleteState(slot.key, site);
  }
  return null;
}

/** 로그아웃: 저장된 로그인 세션을 지운다. (Aside 에는 작업 때만 세션이 들어가므로 따로 로그아웃할 것이 없다) */
export function logoutSite(slot: Slot, site: Site): void {
  deleteState(slot.key, site);
  delete slot.handoff[site];
  delete slot.http[site];
  setLogin(slot, site, "login");
}

// ── 로그인: 비밀번호·2차 인증은 사용자가 Playwright(Chrome) 창에서 직접 한다. ──
// 로그인되면 세션을 암호화해 저장하고, Aside 로 옮겨 쓸 수 있는지 시험한다(결과는 handoff 에 기록).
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
