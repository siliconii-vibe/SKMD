import { NextResponse } from "next/server";
import { runGuarded } from "@/server/guard";
import { getSetJob, startSetJob } from "@/server/setjob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getSetJob(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const u = new URL(req.url);
  const o = u.searchParams.get("onsale");
  const bn = (u.searchParams.get("brand_nm") || "").trim().slice(0, 60);
  return runGuarded(req, { needs: ["cms", "sk"], post: true }, async () => startSetJob(o === "false" ? "false" : o === "all" ? "all" : "true", bn || null));
}
