import { NextResponse } from "next/server";
import { asideGate, fail, jsonResponse } from "@/server/guard";
import { logout } from "@/server/lifecycle";
import { ensureSession } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 사이트별 로그아웃 → 그 사용자 공간에서 해당 사이트를 로그아웃하고 확인한다. 두 사이트 모두 끝나면 공간을 반납한다.
export async function POST(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const site = new URL(req.url).searchParams.get("site");
  if (site !== "cms" && site !== "sk") return jsonResponse(fail("BAD_REQUEST"));
  const down = await asideGate();
  if (down) return jsonResponse(down);
  const r = await logout(await ensureSession(), site);
  return r ? jsonResponse(r) : NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
