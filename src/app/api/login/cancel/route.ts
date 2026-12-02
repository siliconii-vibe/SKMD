import { NextResponse } from "next/server";
import { cancelRoute, parseSite } from "@/server/login-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const site = parseSite(new URL(req.url).searchParams.get("site"));
  return site ? cancelRoute(req, site) : NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
}
