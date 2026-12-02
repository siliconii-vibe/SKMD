import "server-only";
// 로그아웃 · 유휴 정리
import { env } from "./env";
import { logoutSite } from "./login";
import { slotOf, type Session, type Site } from "./session";
import type { Fail } from "./aside";

/** 사이트 하나 로그아웃: 저장된 세션을 지운다. */
export function logout(s: Session, site: Site): Fail | null {
  if (env.devOperator) return { error: "FORBIDDEN", detail: "개발용 운영자 세션에서는 로그아웃하지 않습니다" };
  logoutSite(slotOf(s), site);
  delete s.users[site];
  return null;
}
