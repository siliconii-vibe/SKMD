import "server-only";
// 로그아웃·유휴 정리·슬롯 배정
import { isFail, type Fail } from "./aside";
import { env } from "./env";
import { checkLogin, logoutSite } from "./login";
import { bindSlot, allSlots, releaseSlot, slotOf, type Session, type Site, type Slot } from "./session";

/** 빈 슬롯을 찾아 이 세션에 배정한다. 이전 사용자의 로그인이 남은 슬롯은 건너뛴다(사이트 로그인 상태를 직접 확인). */
export async function assignSlot(s: Session): Promise<{ slot: Slot } | Fail> {
  const cur = slotOf(s);
  if (cur) return { slot: cur };
  if (env.devOperator) return { error: "FORBIDDEN", detail: "개발용 운영자 세션에서는 사용자 로그인을 쓰지 않습니다" };
  let dirtySeen = false;
  for (const slot of allSlots()) {
    if (slot.owner) continue;
    const f = await checkLogin(slot, ["cms", "sk"]);
    if (f) return f;
    if (slot.login.cms.state === "ok" || slot.login.sk.state === "ok") { slot.dirty = true; dirtySeen = true; continue; }
    slot.dirty = false;
    bindSlot(s, slot);
    return { slot };
  }
  return { error: dirtySeen ? "SLOT_DIRTY" : "SLOT_FULL" };
}

/** 사이트 하나 로그아웃. 두 사이트 모두 로그아웃되면 슬롯을 반납한다. */
export async function logout(s: Session, site: Site): Promise<Fail | null> {
  const slot = slotOf(s);
  if (!slot) return null;
  if (env.devOperator) return { error: "FORBIDDEN", detail: "개발용 운영자 세션에서는 로그아웃하지 않습니다" };
  const f = await logoutSite(slot, site);
  if (f) return f;
  delete s.users[site];
  if (slot.login.cms.state !== "ok" && slot.login.sk.state !== "ok") releaseSlot(s, false);
  return null;
}

/** 유휴 세션 정리: 두 사이트 모두 로그아웃 후 반납. 로그아웃을 확인 못 하면 슬롯을 '남은 로그인' 상태로 표시해 다음 사용자에게 배정하지 않는다. */
export async function releaseIdle(s: Session, slot: Slot | undefined): Promise<void> {
  if (!slot || env.devOperator) return;
  let bad = false;
  for (const site of ["cms", "sk"] as const) {
    const r = await logoutSite(slot, site);
    if (isFail(r)) bad = true;
  }
  releaseSlot(s, bad);
}
