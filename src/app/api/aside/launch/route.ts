import { NextResponse } from "next/server";
import { launchAsideApp } from "@/server/aside-launch";
import { fail, jsonResponse } from "@/server/guard";
import { getStatus } from "@/server/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST: 서버 PC 의 Aside 앱을 켠다(켜져 있으면 앞으로 가져온다). 계정 로그인은 하지 않는다. 끝나면 상태를 새로 확인한다.
export async function POST(req: Request) {
  if (req.headers.get("x-local") !== "1") return jsonResponse(fail("FORBIDDEN"));
  const r = await launchAsideApp();
  if (r === "not_found") return jsonResponse(fail("ASIDE_APP_NOT_FOUND"));
  if (r === "failed") return jsonResponse(fail("ASIDE_FAILED"));
  void getStatus({ force: true }).catch(() => undefined);
  return NextResponse.json({ launched: true }, { headers: { "Cache-Control": "no-store" } });
}
