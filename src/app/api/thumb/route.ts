import { badCode, bytesResponse, jsonResponse, runGuarded } from "@/server/guard";
import { thumb } from "@/server/bundle";
import { isFail } from "@/server/aside";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 번들 썸네일 미리보기 (webp + X-Margin 헤더)
export async function GET(req: Request) {
  const cd = (new URL(req.url).searchParams.get("prod_cd") || "").trim();
  if (badCode(cd)) return jsonResponse({ error: "NOT_FOUND" });
  let out: Buffer | null = null;
  let margin = 0;
  const r = await runGuarded(req, { needs: ["cms", "sk"] }, async (ctx) => {
    const t = await thumb(ctx, cd);
    if (isFail(t)) return t;
    out = t.webp;
    margin = t.margin;
    return { ok: true };
  });
  if (!out) return r;
  return bytesResponse(out, { "Content-Type": "image/webp", "X-Margin": String(margin), "Access-Control-Expose-Headers": "X-Margin" });
}
