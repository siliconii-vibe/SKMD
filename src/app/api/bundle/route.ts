import { badCode, jsonResponse, runGuarded } from "@/server/guard";
import { bundle } from "@/server/bundle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 번들 시험 입력·등록. submit=1 이 아니면 항상 시험 모드(스타일코리안 폼에 값만 채우고 저장하지 않는다).
export async function POST(req: Request) {
  const u = new URL(req.url);
  const cd = (u.searchParams.get("prod_cd") || "").trim();
  if (req.headers.get("x-local") === "1" && badCode(cd)) return jsonResponse({ error: "NOT_FOUND" });
  return runGuarded(req, { needs: ["cms", "sk"], post: true }, (ctx) => bundle(ctx, cd, u.searchParams.get("submit") === "1"));
}
