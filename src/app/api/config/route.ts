import { NextResponse } from "next/server";
import { findSession, slotOf } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 등록자 기본값 = 로그인한 CMS 사용자 아이디 (화면에서 바꿀 수 있다)
export async function GET() {
  const s = await findSession();
  const slot = s ? slotOf(s) : undefined;
  const user = slot?.login.cms.state === "ok" ? (slot.login.cms.user ?? s?.users.cms ?? "") : "";
  return NextResponse.json({ registrant: user }, { headers: { "Cache-Control": "no-store" } });
}
