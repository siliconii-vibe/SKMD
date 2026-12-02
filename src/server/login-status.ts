import "server-only";
// 로그인 상태 (GET /api/status · /api/login/status 공용). 저장된 세션을 서버 요청으로 확인한다(15초 보관).
import { NextResponse } from "next/server";
import { checkLogin } from "./login";
import { ensureSession, freshLogin, slotOf } from "./session";

export async function loginStatusResponse(): Promise<NextResponse> {
  const slot = slotOf(await ensureSession());
  if (!freshLogin(slot.login.cms) || !freshLogin(slot.login.sk)) await checkLogin(slot, ["cms", "sk"]);
  const { cms, sk } = slot.login;
  return NextResponse.json(
    { cms: cms.state, sk: sk.state, cmsUser: cms.user ?? null, skUser: sk.user ?? null, http: { cms: slot.http.cms ?? null, sk: slot.http.sk ?? null }, at: Math.max(cms.at, sk.at) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
