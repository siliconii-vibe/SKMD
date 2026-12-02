import { NextResponse } from "next/server";
import { ensureHealthMonitor, getHealth } from "@/server/health";
import { queueSize } from "@/server/guard";
import { findSession, slotOf } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 서버·Aside 상태. 로그인 확인은 하지 않는다(탭을 열지 않는다) — 마지막으로 확인한 값만 돌려준다.
export async function GET() {
  ensureHealthMonitor();
  const h = getHealth();
  const s = await findSession();
  const slot = s ? slotOf(s) : undefined;
  return NextResponse.json(
    { ok: true, queue: queueSize(), aside: { ok: h.ok, code: h.code ?? null, detail: h.detail ?? null, account: h.account ?? null, checkedAt: h.checkedAt }, cmsLogin: slot?.login.cms.state ?? "login", skLogin: slot?.login.sk.state ?? "login", version: "3.0.0-ts" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
