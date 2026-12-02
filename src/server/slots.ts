import "server-only";
// Aside 브라우저 공간은 하나뿐이다(서버 관리자 한 명이 Aside 에 로그인해 둔다). 사용자별 세션은 우리 쪽 암호화 저장소에 있고,
// 작업 직전에 그 사용자의 세션을 이 공간에 넣었다가 작업이 끝나면 지운다(swap.ts).
import { env } from "./env";
import type { Space } from "./aside";

export function asideSpace(): Space {
  return { id: "aside", profileId: env.asideProfile, incognito: env.asideIncognito };
}
