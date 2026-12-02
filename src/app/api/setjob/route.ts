import { NextResponse } from "next/server";
import { runGuarded } from "@/server/guard";
import { getSetJob, startSetJob } from "@/server/setjob";
import { findSession } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const s = await findSession();
  return NextResponse.json(s ? getSetJob(s.hash) : { state: "none" }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const u = new URL(req.url);
  const o = u.searchParams.get("onsale");
  const bn = (u.searchParams.get("brand_nm") || "").trim().slice(0, 60);
  return runGuarded(req, { needs: ["cms", "sk"], post: true }, async (ctx) => startSetJob(ctx, o === "false" ? "false" : o === "all" ? "all" : "true", bn || null));
}

