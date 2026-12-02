import "server-only";
// 모든 API 의 입구. 실행 전에 서버가 직접 확인한다 (화면 확인만 믿지 않는다):
//  1) POST 는 x-local: 1 헤더 필수  2) Aside 정상 여부(ASIDE_DOWN / ASIDE_LOGIN_REQUIRED)  3) 필요한 사이트 로그인(CMS_LOGIN_REQUIRED / SK_LOGIN_REQUIRED)
import { NextResponse } from "next/server";
import { ensureHealthMonitor, getHealth, refreshHealth } from "./health";
import { isFail, queueLength, type Fail, type Space } from "./aside";
import { checkLogin } from "./login";
import { ensureSession, freshLogin, setLogin, slotOf, startIdleCleaner, type Session, type Site, type Slot } from "./session";
import { errorMessage, httpStatusFor, type ErrorCode } from "@/shared/errors";
import { releaseIdle } from "./lifecycle";

export type Ctx = { session: Session; slot: Slot; space: Space; key: string };

export function fail(error: ErrorCode, detail?: string): Fail {
  return detail === undefined ? { error } : { error, detail };
}

const noStore = { "Cache-Control": "no-store" };

export function jsonResponse(r: unknown): NextResponse {
  if (isFail(r)) return NextResponse.json(r, { status: httpStatusFor(r.error as ErrorCode), headers: noStore });
  return NextResponse.json(r, { headers: noStore });
}

export function bytesResponse(body: Buffer, headers: Record<string, string>): NextResponse {
  return new NextResponse(new Uint8Array(body), { status: 200, headers: { ...noStore, ...headers } });
}

const LOGIN_CODE: Record<Site, ErrorCode> = { cms: "CMS_LOGIN_REQUIRED", sk: "SK_LOGIN_REQUIRED" };

/** Aside 상태 확인 (시작 시·1분마다 감시 중인 값). 아직 한 번도 안 봤으면 지금 본다. */
export async function asideGate(): Promise<Fail | null> {
  ensureHealthMonitor();
  startIdleCleaner(releaseIdle);
  let h = getHealth();
  if (h.checkedAt === 0) h = await refreshHealth();
  return h.ok ? null : fail(h.code ?? "ASIDE_DOWN", h.detail);
}

export async function sessionCtx(): Promise<{ ctx: Ctx } | { fail: Fail }> {
  const session = await ensureSession();
  const slot = slotOf(session);
  if (!slot) return { fail: fail("CMS_LOGIN_REQUIRED") };
  return { ctx: { session, slot, space: slot.space, key: session.hash } };
}

/** 필요한 사이트 로그인을 확인한다. 15초 안에 확인했거나 작업이 성공한 적이 있으면 다시 열지 않는다. */
export async function requireLogin(slot: Slot, needs: Site[]): Promise<Fail | null> {
  const stale = needs.filter((s) => !freshLogin(slot.login[s]));
  if (stale.length) {
    const f = await checkLogin(slot, stale);
    if (f) return f;
  }
  for (const s of needs) if (slot.login[s].state !== "ok") return fail(LOGIN_CODE[s]);
  return null;
}

export type RouteOpts = { needs: Site[]; post?: boolean };

/** 로그인 필요 API 한 건을 실행한다. 작업 도중 로그인 화면으로 튕기면 그 작업만 해당 코드로 끝내고 상태를 갱신한다. */
export async function runGuarded<T>(req: Request, opts: RouteOpts, run: (ctx: Ctx) => Promise<T | Fail>): Promise<NextResponse> {
  if (opts.post && req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  const down = await asideGate();
  if (down) return jsonResponse(down);
  const s = await sessionCtx();
  if ("fail" in s) {
    const needs = opts.needs[0];
    return jsonResponse(fail(needs ? LOGIN_CODE[needs] : "CMS_LOGIN_REQUIRED"));
  }
  const gate = await requireLogin(s.ctx.slot, opts.needs);
  if (gate) return jsonResponse(gate);
  let r: T | Fail;
  try {
    r = await run(s.ctx);
  } catch (e) {
    console.error(errorMessage("BROWSER"), e instanceof Error ? e.message : e);
    r = fail("BROWSER");
  }
  if (isFail(r)) {
    if (r.error === "CMS_LOGIN_REQUIRED") setLogin(s.ctx.slot, "cms", "login");
    if (r.error === "SK_LOGIN_REQUIRED") setLogin(s.ctx.slot, "sk", "login");
  } else {
    for (const n of opts.needs) setLogin(s.ctx.slot, n, "ok");
  }
  return jsonResponse(r);
}

export function queueSize(): number {
  return queueLength();
}

export function badCode(cd: string): boolean {
  return !cd || cd.length > 60 || /[\x00-\x1f]/.test(cd);
}
