import { NextResponse } from "next/server";
import { fail, jsonResponse } from "@/server/guard";
import { getStatus, openLogin } from "@/server/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST: 그 사이트의 로그인 화면을 서버 PC 의 Aside 창에 눈에 보이게 연다(운영자가 2차 인증까지 직접 한다). 비밀번호는 받지 않는다.
// GET: 그 사이트만 다시 확인한다(화면이 3초마다 부른다).
type P = { params: Promise<{ site: string }> };
const site = (v: string) => (v === "cms" || v === "sk" ? v : null);

export async function POST(req: Request, { params }: P) {
  const s = site((await params).site);
  if (!s || req.headers.get("x-local") !== "1") return jsonResponse(fail(s ? "FORBIDDEN" : "BAD_REQUEST"));
  const st = await getStatus();
  if (st.aside.state !== "ok") return jsonResponse(fail(st.aside.state === "login" ? "ASIDE_LOGIN_REQUIRED" : "ASIDE_DOWN"));
  return (await openLogin(s)) ? NextResponse.json({ started: true }, { headers: { "Cache-Control": "no-store" } }) : jsonResponse(fail("ASIDE_FAILED"));
}

export async function GET(_req: Request, { params }: P) {
  const s = site((await params).site);
  if (!s) return jsonResponse(fail("BAD_REQUEST"));
  const st = await getStatus({ force: true, sites: [s] });
  return NextResponse.json({ state: st[s] }, { headers: { "Cache-Control": "no-store" } });
}
