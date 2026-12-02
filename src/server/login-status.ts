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
  if (!slot || down) {
    // 슬롯이 없으면(아직 로그인한 적 없음) 탭을 열지 않고 "로그인 필요"로 답한다
    return NextResponse.json({ cms: slot ? "error" : "login", sk: slot ? "error" : "login", at: Date.now(), aside, hasSpace: !!slot }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!freshLogin(slot.login.cms) || !freshLogin(slot.login.sk)) {
    const f = await checkLogin(slot, ["cms", "sk"]);
    if (f && isFail(f)) return jsonResponse(f);
  }
  const { cms, sk } = slot.login;
  return NextResponse.json(
    { cms: cms.state, sk: sk.state, cmsUser: cms.user ?? null, skUser: sk.user ?? null, at: Math.max(cms.at, sk.at), aside, hasSpace: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
