import { NextResponse } from "next/server";
import { badCode, fail, jsonResponse, requireLogin } from "@/server/guard";
import { dismissJob, listJobs, startBundleJob } from "@/server/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  return NextResponse.json({ jobs: listJobs() }, { headers: noStore });
}

const REASON = {
  NO_PREVIEW: "성공한 미리보기가 없어 등록할 수 없습니다. 먼저 미리보기를 해 주세요.",
  PREVIEW_STALE: "미리보기가 오래되었습니다. 미리보기를 다시 해 주세요.",
  PREVIEW_USED: "이 미리보기로는 이미 등록을 시작했습니다. 목록에서 결과를 확인하거나 미리보기를 다시 해 주세요.",
  NOT_CONFIRMED: "확인창에서 [등록]을 눌러야 등록할 수 있습니다.",
} as const;

// 번들 미리보기/등록 작업 시작. 등록(submit=1)은 성공한 미리보기(preview=작업id)와 확인창 확인(confirm=1)이 있을 때만 시작한다.
export async function POST(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  const u = new URL(req.url);
  const cd = (u.searchParams.get("prod_cd") || "").trim();
  if (u.searchParams.get("kind") !== "bundle" || badCode(cd)) return jsonResponse(fail("BAD_REQUEST"));
  const gate = await requireLogin(["cms", "sk"]); // 서버가 다시 확인한다
  if (gate) return jsonResponse(gate);
  const r = startBundleJob({ cd, submit: u.searchParams.get("submit") === "1", previewId: u.searchParams.get("preview") ?? undefined, confirmed: u.searchParams.get("confirm") === "1" });
  if ("gate" in r) return jsonResponse(fail("REGISTER_BLOCKED", REASON[r.gate.reason]));
  if ("error" in r) return jsonResponse(r);
  return NextResponse.json({ job: r.job }, { headers: noStore });
}

export async function DELETE(req: Request) {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403, headers: noStore });
  dismissJob(new URL(req.url).searchParams.get("id") ?? "");
  return NextResponse.json({ ok: true }, { headers: noStore });
}
