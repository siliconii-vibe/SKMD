import { NextResponse } from "next/server";
import { env } from "@/server/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 등록자 기본값 = 서버 설정(DEFAULT_REGISTRANT, 없으면 빈 값). 화면에서 바꿀 수 있다.
export async function GET() {
  return NextResponse.json({ registrant: env.defaultRegistrant }, { headers: { "Cache-Control": "no-store" } });
}
