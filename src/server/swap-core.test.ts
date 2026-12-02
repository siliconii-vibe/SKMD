import { describe, expect, it } from "vitest";
import { swapIn, swapOut, type SwapPort, type SwapSite, type SwapState } from "./swap-core";

/** 가짜 Aside 공간: 사이트별로 지금 로그인된 소유자와 로그 */
function fake(opts: { httpOnlyLeft?: boolean; noSession?: string[] } = {}) {
  const aside: Record<SwapSite, string | null> = { cms: null, sk: null };
  const sticky: Record<SwapSite, boolean> = { cms: false, sk: false };
  const log: string[] = [];
  const port: SwapPort = {
    async clear(site) { log.push(`clear:${site}`); if (!(opts.httpOnlyLeft && sticky[site])) aside[site] = null; },
    async loggedIn(site) { return aside[site] !== null; },
    async apply(site, owner) { log.push(`apply:${site}:${owner}`); if (opts.noSession?.includes(owner)) return false; aside[site] = owner; sticky[site] = true; return true; },
  };
  return { port, aside, log };
}
const st = (): SwapState => ({ dirty: new Set() });

describe("사용자 세션 교체(swap)", () => {
  it("작업마다 지우고 → 넣고 → 확인 → 끝나면 지운다. 다음 사용자는 이전 사용자의 세션을 보지 못한다", async () => {
    const f = fake(); const s = st();
    expect((await swapIn(f.port, "A", ["cms"], s)).ok).toBe(true);
    expect(f.aside.cms).toBe("A");
    await swapOut(f.port, ["cms"], s);
    expect(f.aside.cms).toBeNull();
    expect((await swapIn(f.port, "B", ["cms"], s)).ok).toBe(true);
    expect(f.aside.cms).toBe("B");
    expect(f.log).toEqual(["clear:cms", "apply:cms:A", "clear:cms", "clear:cms", "apply:cms:B"]);
  });
  it("넣기 전에 항상 지운다(이전 작업이 정리 안 됐어도 소유자 세션만 남는다)", async () => {
    const f = fake(); const s = st();
    f.aside.sk = "A"; // 이전 작업이 남긴 상태
    expect((await swapIn(f.port, "B", ["sk"], s)).ok).toBe(true);
    expect(f.aside.sk).toBe("B");
    expect(f.log[0]).toBe("clear:sk");
  });
  it("사용자 세션을 못 옮기면 HANDOFF_FAILED 이고 Aside 에 남기지 않는다(관리자 세션으로 대체하지 않는다)", async () => {
    const f = fake({ noSession: ["A"] }); const s = st();
    const r = await swapIn(f.port, "A", ["cms", "sk"], s);
    expect(r).toMatchObject({ ok: false, code: "HANDOFF_FAILED", site: "cms" });
    expect(f.aside.cms).toBeNull();
    expect(f.log.some((l) => l.startsWith("apply:sk"))).toBe(false);
  });
  it("지워지지 않는 로그인이 남으면 SPACE_DIRTY 로 막는다", async () => {
    const f = fake({ httpOnlyLeft: true }); const s = st();
    expect((await swapIn(f.port, "A", ["cms"], s)).ok).toBe(true);
    await swapOut(f.port, ["cms"], s); // 지워지지 않음
    expect(s.dirty.has("cms")).toBe(true);
    expect(await swapIn(f.port, "B", ["cms"], s)).toMatchObject({ ok: false, code: "SPACE_DIRTY" });
    expect(f.aside.cms).toBe("A"); // B 의 세션을 덮어쓰거나 A 의 것을 B 에게 쓰지 않았다
  });
  it("직렬 실행: 두 사용자의 작업이 겹치지 않는다", async () => {
    const f = fake(); const s = st();
    let chain: Promise<unknown> = Promise.resolve();
    const seen: string[] = [];
    const job = (owner: string) => { chain = chain.then(async () => { await swapIn(f.port, owner, ["cms"], s); await new Promise((r) => setTimeout(r, 5)); seen.push(f.aside.cms ?? "none"); await swapOut(f.port, ["cms"], s); }); return chain; };
    await Promise.all([job("A"), job("B"), job("A")]);
    expect(seen).toEqual(["A", "B", "A"]);
  });
});
