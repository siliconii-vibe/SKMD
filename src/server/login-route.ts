import "server-only";
// POST /api/login/cms · /api/login/sk 공용 처리
import { NextResponse } from "next/server";
import { z } from "zod";
import { asideGate, fail, jsonResponse } from "./guard";
import { assignSlot } from "./lifecycle";
import { loginSite } from "./login";
import { ensureSession, persist, type Site } from "./session";
import { isFail } from "./aside";
import { env } from "./env";

const body = z.object({ id: z.string().min(1).max(100), pw: z.string().min(1).max(200) });

/**
 * 비밀번호는 로그인에만 쓰고 바로 버린다. 메모리·파일·로그에 남기지 않는다(요청 본문은 기록하지 않는다).
 * 응답에는 화면에 표시할 사용자 표시(입력한 아이디)만 담는다.
 */
export async function loginRoute(req: Request, site: Site): Promise<NextResponse> {
  if (req.headers.get("x-local") !== "1") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (env.devOperator) return jsonResponse(fail("FORBIDDEN", "개발용 운영자 세션에서는 사용자 로그인을 쓰지 않습니다"));
  let parsed: z.infer<typeof body>;
  try { parsed = body.parse(await req.json()); } catch { return jsonResponse(fail("BAD_REQUEST")); }
  const down = await asideGate();
  if (down) return jsonResponse(down);
  const session = await ensureSession();
  const a = await assignSlot(session);
  if ("error" in a) return jsonResponse(a);
  const r = await loginSite(a.slot, session.hash, site, parsed.id.trim(), parsed.pw);
  parsed = { id: "", pw: "" }; // 비밀번호 참조를 버린다
  if (isFail(r)) return jsonResponse(r);
  session.users[site] = r.user;
  persist();
  return NextResponse.json({ ok: true, user: r.user }, { headers: { "Cache-Control": "no-store" } });
}
