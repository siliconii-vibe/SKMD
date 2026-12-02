import "server-only";
// 로그인 처리: 우리 시스템은 비밀번호를 받지 않는다. 사용자가 Aside 브라우저 탭에서 직접 로그인(2차 인증 포함)하고, 서버는 확인만 한다.
//  POST /api/login/{cms|sk}        로그인 탭을 열어 맨 앞으로
//  GET  /api/login/wait?site=      로그인 탭 확인(화면이 3초마다, 최대 5분)
//  POST /api/login/cancel?site=    취소(탭 닫기)
import { NextResponse } from "next/server";
import { asideGate, fail, jsonResponse } from "./guard";
import { assignSlot } from "./lifecycle";
import { beginLogin, cancelLogin, pollLogin } from "./login";
import { env } from "./env";
import { ensureSession, slotOf, type Site } from "./session";

const noStore = { "Cache-Control": "no-store" };
export const parseSite = (v: string | null): Site | null => (v === "cms" || v === "sk" ? v : null);

export async function startRoute(req: Request, site: Site): Promise<NextResponse> {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (env.devOperator) return jsonResponse(fail("FORBIDDEN", "개발용 운영자 세션에서는 사용자 로그인을 쓰지 않습니다"));
  const down = await asideGate();
  if (down) return jsonResponse(down);
  const a = await assignSlot(await ensureSession());
  if ("error" in a) return jsonResponse(a);
  const r = await beginLogin(a.slot, site);
  return jsonResponse(r);
}

export async function waitRoute(site: Site): Promise<NextResponse> {
  const slot = slotOf(await ensureSession());
  if (!slot) return NextResponse.json({ state: "none" }, { headers: noStore });
  return jsonResponse(await pollLogin(slot, site));
}

export async function cancelRoute(req: Request, site: Site): Promise<NextResponse> {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const slot = slotOf(await ensureSession());
  if (slot) await cancelLogin(slot, site);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
