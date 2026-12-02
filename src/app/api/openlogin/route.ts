import { NextResponse } from "next/server";
import { asideGate, fail, jsonResponse } from "@/server/guard";
import { assignSlot } from "@/server/lifecycle";
import { openLoginTab } from "@/server/login";
import { ensureSession } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 사용자가 서버 PC 앞에서 직접 로그인할 때: 그 사용자 공간의 Aside 에 로그인 화면 탭을 띄운다 (캡차·2단계 인증 대비).
export async function POST(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const site = new URL(req.url).searchParams.get("site");
  if (site !== "cms" && site !== "sk") return jsonResponse(fail("BAD_REQUEST"));
  const down = await asideGate();
  if (down) return jsonResponse(down);
  const a = await assignSlot(await ensureSession());
  if ("error" in a) return jsonResponse(a);
  return (await openLoginTab(a.slot, site)) ? NextResponse.json({ opened: true }, { headers: { "Cache-Control": "no-store" } }) : jsonResponse(fail("ASIDE_FAILED"));
}
