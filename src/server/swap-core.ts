// 사용자 세션 교체 규칙(순수): Aside 공간은 하나뿐이므로, 작업 직전에 그 사이트의 쿠키를 지우고 작업 소유자의 세션을 넣은 뒤
// Aside 에서 로그인됐는지 확인하고, 작업이 끝나면 다시 지운다. 직렬 대기열이 한 번에 한 작업만 돌리므로 사용자끼리 세션이 섞이지 않는다.
// 지워지지 않은 로그인이 남으면(httpOnly 쿠키 등) 그 사이트는 '오염'으로 표시하고 이후 작업을 막는다 — 다른 사용자에게 보이면 안 되기 때문이다.
export type SwapSite = "cms" | "sk";
export type SwapPort = {
  /** Aside 공간에서 그 사이트의 쿠키를 지운다 */
  clear(site: SwapSite): Promise<void>;
  /** Aside 공간이 그 사이트에 로그인돼 있는가 */
  loggedIn(site: SwapSite): Promise<boolean>;
  /** 소유자의 저장된 세션을 넣는다. 못 넣으면 false (저장된 세션 없음·httpOnly 쿠키뿐 등) */
  apply(site: SwapSite, owner: string): Promise<boolean>;
};
type SwapFail = { ok: false; code: "HANDOFF_FAILED" | "SPACE_DIRTY"; site: SwapSite; reason: string };
export type SwapResult = { ok: true } | SwapFail;
export type SwapState = { dirty: Set<SwapSite> };

export async function swapIn(port: SwapPort, owner: string, sites: SwapSite[], st: SwapState): Promise<SwapResult> {
  for (const site of sites) {
    if (st.dirty.has(site)) return { ok: false, code: "SPACE_DIRTY", site, reason: "이전 작업의 로그인이 Aside에서 지워지지 않았습니다" };
    await port.clear(site);
    if (await port.loggedIn(site)) { st.dirty.add(site); return { ok: false, code: "SPACE_DIRTY", site, reason: "쿠키를 지운 뒤에도 Aside가 로그인 상태입니다(httpOnly 쿠키 등)" }; }
    if (!(await port.apply(site, owner))) return { ok: false, code: "HANDOFF_FAILED", site, reason: "사용자 세션을 Aside로 옮기지 못했습니다" };
    if (!(await port.loggedIn(site))) { await port.clear(site); return { ok: false, code: "HANDOFF_FAILED", site, reason: "옮긴 세션으로 Aside에서 로그인이 확인되지 않았습니다" }; }
  }
  return { ok: true };
}

export async function swapOut(port: SwapPort, sites: SwapSite[], st: SwapState): Promise<void> {
  for (const site of sites) {
    await port.clear(site);
    if (await port.loggedIn(site)) st.dirty.add(site);
  }
}
