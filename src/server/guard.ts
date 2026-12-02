import "server-only";
// 모든 API 의 입구. 실행 전에 서버가 직접 확인한다 (화면 확인만 믿지 않는다):
//  1) POST 는 x-local: 1 헤더 필수  2) Aside 정상 여부(ASIDE_DOWN / ASIDE_LOGIN_REQUIRED)  3) 필요한 사이트 로그인(CMS_LOGIN_REQUIRED / SK_LOGIN_REQUIRED)
import { NextResponse } from "next/server";
import { isFail, type Fail } from "./aside";
import { getStatus, markSite, type Site } from "./status";
import { errorMessage, httpStatusFor, type ErrorCode } from "@/shared/errors";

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

/** Aside·필요한 사이트 로그인을 확인한다. 15초 안에 확인했거나 작업이 성공한 적이 있으면 다시 열지 않는다. */
export async function requireLogin(needs: Site[]): Promise<Fail | null> {
  const st = await getStatus({ sites: needs });
  if (st.aside.state === "login") return fail("ASIDE_LOGIN_REQUIRED");
  if (st.aside.state === "down") return fail("ASIDE_DOWN");
  for (const s of needs) if (st[s] !== "ok") return fail(st[s] === "error" ? "TIMEOUT" : LOGIN_CODE[s]);
  return null;
}

export type RouteOpts = { needs: Site[]; post?: boolean };

/** 로그인 필요 API 한 건을 실행한다. 작업 도중 로그인 화면으로 튕기면 그 작업만 해당 코드로 끝내고 상태를 갱신한다. */
export async function runGuarded<T>(req: Request, opts: RouteOpts, run: () => Promise<T | Fail>): Promise<NextResponse> {
  if (opts.post && req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  const gate = await requireLogin(opts.needs);
  if (gate) return jsonResponse(gate);
  return jsonResponse(await guardedRun(opts.needs, run));
}

/** 게이트 없이 작업만 실행하고 결과로 로그인 상태를 갱신한다 (백그라운드 작업이 쓴다) */
export async function guardedRun<T>(needs: Site[], run: () => Promise<T | Fail>): Promise<T | Fail> {
  let r: T | Fail;
  try {
    r = await run();
  } catch (e) {
    console.error(errorMessage("BROWSER"), e instanceof Error ? e.message : e);
    r = fail("BROWSER");
  }
  if (isFail(r)) {
    if (r.error === "CMS_LOGIN_REQUIRED") markSite("cms", "login");
    if (r.error === "SK_LOGIN_REQUIRED") markSite("sk", "login");
  } else {
    for (const n of needs) markSite(n, "ok");
  }
  return r;
}

export function badCode(cd: string): boolean {
  return !cd || cd.length > 60 || /[\x00-\x1f]/.test(cd);
}
