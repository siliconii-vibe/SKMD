import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 서버가 살아 있는지.
export async function GET() {
  return NextResponse.json({ ok: true, version: "4.0.0-operator" }, { headers: { "Cache-Control": "no-store" } });
}
