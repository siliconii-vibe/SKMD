import { badCode, jsonResponse, runGuarded } from "@/server/guard";
import { fillPrice } from "@/server/sk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 프로모션가를 스타일코리안 수정 화면에 "입력만" 한다 (저장 안 함)
export async function POST(req: Request) {
  const u = new URL(req.url);
  const cd = (u.searchParams.get("prod_cd") || "").trim();
  if (req.headers.get("x-local") === "1" && badCode(cd)) return jsonResponse({ error: "NOT_FOUND" });
  return runGuarded(req, { needs: ["sk"], post: true }, (ctx) => fillPrice(ctx, cd, u.searchParams.get("price")));
}
