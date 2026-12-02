import { bytesResponse, jsonResponse, fail } from "@/server/guard";
import { readJobThumb } from "@/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 미리보기 작업이 만든 번들 썸네일(webp)
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const b = /^[\w-]{1,40}$/.test(id) ? readJobThumb(id) : null;
  if (!b) return jsonResponse(fail("NOT_FOUND"));
  return bytesResponse(b, { "Content-Type": "image/webp" });
}
