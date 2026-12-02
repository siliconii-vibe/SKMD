import "server-only";
// 사용자별 Aside 브라우저 공간(슬롯) 정의 — spec 5-1.
// 한 Aside 프로필은 쿠키를 공유하므로, 사용자마다 쿠키가 분리된 공간이 필요하다.
//  (가) 사용자별 프로필: 운영자가 Aside 앱에서 프로필을 미리 만들어 두고 ASIDE_SLOTS 에 ID 를 적는다. 로그인한 사용자에게 빈 슬롯을 배정.
//  (나) incognito: 프로필의 incognito 창은 한 개의 쿠키 저장소를 공유한다(프로필 하나당 슬롯 1개) — 프로필이 하나뿐인 PC의 대안.
// 운영자 기본 프로필(첫 프로필)의 일반 창은 사용자 작업에 쓰지 않는다 (개발용 DEV_OPERATOR_SESSION 제외).
import { env } from "./env";
import type { Space } from "./aside";

export function slotDefs(): Space[] {
  if (env.devOperator) return [{ id: "operator", incognito: false }];
  const out: Space[] = [];
  for (const [i, tok] of env.slots.split(",").map((s) => s.trim()).filter(Boolean).entries()) {
    const [pid, flag] = tok.split(":");
    const profileId = !pid || pid === "default" ? undefined : pid;
    out.push({ id: `slot${i + 1}`, profileId, incognito: flag === "incognito" });
  }
  return out;
}
