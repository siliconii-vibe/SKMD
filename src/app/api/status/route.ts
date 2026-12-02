import { NextResponse } from "next/server";
import { getStatus } from "@/server/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Aside · CMS · 스타일코리안 로그인 상태. ?fresh=1 이면 보관값을 쓰지 않고 다시 확인한다.
export async function GET(req: Request) {
  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  return NextResponse.json(await getStatus({ force: fresh }), { headers: { "Cache-Control": "no-store" } });
}
