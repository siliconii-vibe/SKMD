import "server-only";
// 로그인 체크리스트용 상태 (GET /api/status · /api/login/status 공용)
import { NextResponse } from "next/server";
import { asideGate, jsonResponse } from "./guard";
import { checkLogin } from "./login";
import { getHealth } from "./health";
import { ensureSession, freshLogin, slotOf } from "./session";
import { isFail } from "./aside";

export async function loginStatusResponse(): Promise<NextResponse> {
  const session = await ensureSession();
  const down = await asideGate();
  const h = getHealth();
  const aside = { ok: h.ok, code: h.code ?? null, detail: h.detail ?? null, account: h.account ?? null };
  const slot = slotOf(session);
  if (down) {
    return NextResponse.json({ cms: "error", sk: "error", at: Date.now(), aside }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!freshLogin(slot.login.cms) || !freshLogin(slot.login.sk)) {
    const f = await checkLogin(slot, ["cms", "sk"]);
    if (f && isFail(f)) return jsonResponse(f);
  }
  const { cms, sk } = slot.login;
  return NextResponse.json(
    { cms: cms.state, sk: sk.state, cmsUser: cms.user ?? null, skUser: sk.user ?? null, handoff: { cms: slot.handoff.cms ?? null, sk: slot.handoff.sk ?? null }, http: { cms: slot.http.cms ?? null, sk: slot.http.sk ?? null }, at: Math.max(cms.at, sk.at), aside },
    { headers: { "Cache-Control": "no-store" } },
  );
}
