import { jsonResponse, runGuarded } from "@/server/guard";
import { searchBrands } from "@/server/setjob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (!q) return jsonResponse({ rows: [] });
  return runGuarded(req, { needs: ["sk"] }, (ctx) => searchBrands(ctx, q));
}
