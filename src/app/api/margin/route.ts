import { badCode, jsonResponse, runGuarded } from "@/server/guard";
import { margin, marginMany } from "@/server/bundle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** prod_cd=코드 1건, 또는 codes=코드,코드 (최대 10건)를 한 번에 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const many = sp.get("codes");
  if (many !== null) {
    const codes = many.split(",").map((s) => s.trim()).filter((s) => s && !badCode(s));
    if (!codes.length || codes.length > 10) return jsonResponse({ error: "NOT_FOUND" });
    return runGuarded(req, { needs: ["cms", "sk"] }, () => marginMany(codes));
  }
  const cd = (sp.get("prod_cd") || "").trim();
  if (badCode(cd)) return jsonResponse({ error: "NOT_FOUND" });
  return runGuarded(req, { needs: ["cms", "sk"] }, () => margin(cd));
}
