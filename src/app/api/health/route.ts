import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 서버 상태(살아 있는지). 실행은 사용자 세션으로 서버가 직접 하므로 Aside 상태와 무관하다.
export async function GET() {
  return NextResponse.json({ ok: true, version: "3.0.0-ts" }, { headers: { "Cache-Control": "no-store" } });
}
