import { NextResponse } from "next/server";
import { badCode, fail, runGuarded } from "@/server/guard";
import { getBoardJob, startBoardJob } from "@/server/boardjob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getBoardJob(), { headers: { "Cache-Control": "no-store" } });
}

// 번들 현황판 조회 시작 (읽기 전용): 단일 상품코드를 받아 백그라운드 작업으로 돌린다
export async function POST(req: Request) {
  const code = (new URL(req.url).searchParams.get("code") || "").trim();
  return runGuarded(req, { needs: ["cms", "sk"], post: true }, async () => (badCode(code) ? fail("BAD_REQUEST") : startBoardJob(code)));
}
