import { NextResponse } from "next/server";
import { badCode, fail, jsonResponse, requireLogin, sessionCtx } from "@/server/guard";
import { loadCatalog } from "@/server/catalog/loader";
import { dismissJob, listJobs, startBundleJob } from "@/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const { ctx } = await sessionCtx();
  return NextResponse.json({ jobs: listJobs(ctx.key) }, { headers: noStore });
}

// 번들 시험 입력/등록 작업 시작. submit=1 은 사람이 확인창에서 [등록]을 누른 요청에서만 보낸다.
export async function POST(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  const u = new URL(req.url);
  const cd = (u.searchParams.get("prod_cd") || "").trim();
  if (u.searchParams.get("kind") !== "bundle" || badCode(cd)) return jsonResponse(fail("BAD_REQUEST"));
  const { ctx } = await sessionCtx();
  const gate = await requireLogin(ctx.slot, ["cms", "sk"]); // 서버가 다시 확인한다
  if (!gate && !loadCatalog().get("sk.product.search")?.verified) return jsonResponse(fail("SK_CATALOG_MISSING"));
  if (gate) return jsonResponse(gate);
  const job = startBundleJob(ctx, cd, u.searchParams.get("submit") === "1");
  return NextResponse.json({ job }, { headers: noStore });
}

export async function DELETE(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  const { ctx } = await sessionCtx();
  dismissJob(ctx.key, new URL(req.url).searchParams.get("id") ?? "");
  return NextResponse.json({ ok: true }, { headers: noStore });
}
