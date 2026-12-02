import { runGuarded } from "@/server/guard";
import { list } from "@/server/cms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const registrant = (u.searchParams.get("registrant") || "").slice(0, 300);
  const page = parseInt(u.searchParams.get("page") ?? "", 10) || 1;
  return runGuarded(req, { needs: ["cms"] }, (ctx) => list(ctx, registrant, page, u.searchParams.get("refresh") === "1", u.searchParams.get("more") === "1"));
}
