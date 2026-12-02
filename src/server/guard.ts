import "server-only";
// 모든 API 의 입구. 실행 전에 서버가 직접 확인한다 (화면 확인만 믿지 않는다):
//  1) POST 는 x-local: 1 헤더 필수  2) Aside 정상 여부(ASIDE_DOWN / ASIDE_LOGIN_REQUIRED)  3) 필요한 사이트 로그인(CMS_LOGIN_REQUIRED / SK_LOGIN_REQUIRED)
import { NextResponse } from "next/server";
import { isFail, type Fail } from "./aside";
import { loadCatalog } from "./catalog/loader";
import { checkLogin } from "./login";
import { ensureSession, freshLogin, setLogin, slotOf, startIdleCleaner, type Session, type Site, type Slot } from "./session";
import { errorMessage, httpStatusFor, type ErrorCode } from "@/shared/errors";

export type Ctx = { session: Session; slot: Slot; key: string };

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

export async function sessionCtx(): Promise<{ ctx: Ctx }> {
  startIdleCleaner(); // 8시간 안 쓴 세션과 저장된 로그인 세션을 지운다
  const session = await ensureSession();
  const slot = slotOf(session);
  return { ctx: { session, slot, key: session.hash } };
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
  // 스타일코리안을 쓰는 기능은 검증된 카탈로그 액션이 있어야 한다(없으면 관리자 세션으로 대체하지 않고 멈춘다)
  if (opts.needs.includes("sk") && !skReady()) return jsonResponse(fail("SK_CATALOG_MISSING"));
  const s = await sessionCtx();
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

export function badCode(cd: string): boolean {
  return !cd || cd.length > 60 || /[\x00-\x1f]/.test(cd);
}

/** 스타일코리안 읽기 액션(sk.product.search)이 실제 로그인으로 확인돼 카탈로그에 있는가 */
function skReady(): boolean {
  const a = loadCatalog().get("sk.product.search");
  return !!a && a.verified;
}
