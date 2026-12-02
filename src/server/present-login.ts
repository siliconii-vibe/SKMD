import "server-only";
// 로그인 화면을 "사람에게 보여 주는" 단계 — 이 인터페이스 하나 뒤에 둔다.
// 현재 구현(자리표시): 서버 PC 의 Aside 에 눈에 보이는 탭을 열어 맨 앞으로 가져온다.
// 최종 사용자는 Aside 가 없고 서버 PC 앞에 있지 않을 수 있어 바뀔 수 있다(예: 우리 웹 화면 안의 원격 로그인 보기).
// 슬롯 배정 · 로그인 여부 폴링 · 로그인 감지 · 취소/시간 초과 · 서버 강제 검사는 이 단계와 무관하게 그대로다.
import { openLoginTab, type Fail } from "./aside";
import type { Slot, Site } from "./session";

export type Presented = { id: string };

/** 그 사용자 슬롯에서 사이트 로그인 화면을 열어 사람이 로그인할 수 있게 한다. 열린 탭 식별자를 돌려준다. */
export async function presentLogin(slot: Slot, site: Site, url: string): Promise<Presented | Fail> {
  void site;
  return openLoginTab(slot.space, url);
}
