import { badCode, jsonResponse, runGuarded } from "@/server/guard";
import { margin } from "@/server/bundle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cd = (new URL(req.url).searchParams.get("prod_cd") || "").trim();
  if (badCode(cd)) return jsonResponse({ error: "NOT_FOUND" });
  return runGuarded(req, { needs: ["cms", "sk"] }, (ctx) => margin(ctx, cd));
}
