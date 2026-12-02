import { jsonResponse, runGuarded } from "@/server/guard";
import { costsBatch } from "@/server/cms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const codes = (new URL(req.url).searchParams.get("codes") || "").split(",").map((s) => s.trim()).filter((s) => s && s.length <= 60 && !/[\x00-\x1f]/.test(s));
  if (!codes.length) return jsonResponse({ error: "NOT_FOUND" });
  return runGuarded(req, { needs: ["cms"] }, (ctx) => costsBatch(ctx, codes));
}
