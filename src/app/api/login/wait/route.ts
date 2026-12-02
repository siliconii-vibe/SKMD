import { NextResponse } from "next/server";
import { parseSite, waitRoute } from "@/server/login-route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const site = parseSite(new URL(req.url).searchParams.get("site"));
  return site ? waitRoute(site) : NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
}
