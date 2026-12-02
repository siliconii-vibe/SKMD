import "server-only";
// 작업 단위 실행: 직렬 대기열에 한 번 들어가, Aside 가 필요한 첫 호출 직전에 사용자 세션을 넣고 작업이 끝나면 지운다.
import { enqueue, jobStore, type Fail } from "./aside";
import { env } from "./env";
import { asidePort } from "./handoff";
import { swapIn, swapOut, type SwapSite, type SwapState } from "./swap-core";
import type { Slot } from "./session";

const g = globalThis as unknown as { __bmSwap?: SwapState };
const swapState: SwapState = (g.__bmSwap ??= { dirty: new Set<SwapSite>() });

const REASON_CODE = { HANDOFF_FAILED: "HANDOFF_FAILED", SPACE_DIRTY: "SPACE_DIRTY" } as const;

/**
 * 작업 한 건(여러 Aside 호출 묶음)을 독점 실행한다. 이미 작업 안이면 그대로 이어서 실행한다.
 * 개발 모드(운영자 세션)는 사용자 세션 교체 없이 운영자 프로필을 그대로 쓴다.
 */
export async function inJob<T>(slot: Slot, sites: SwapSite[], fn: () => Promise<T | Fail>): Promise<T | Fail> {
  if (jobStore.getStore()) return fn();
  return enqueue(async () => {
    let swapped = false;
    let failure: Fail | null = null;
    const port = asidePort(slot.space);
    const ensure = async (): Promise<Fail | null> => {
      if (env.devOperator || swapped || !sites.length) return failure;
      swapped = true;
      const r = await swapIn(port, slot.key, sites, swapState);
      if (!r.ok) failure = { error: REASON_CODE[r.code], detail: `${r.site === "cms" ? "CMS" : "스타일코리안"}: ${r.reason}` };
      return failure;
    };
    return jobStore.run({ ensure }, async () => {
      try { return await fn(); }
      finally { if (swapped && !env.devOperator) await swapOut(port, sites, swapState); }
    });
  });
}

/** 로그인 직후 시험: 이 사용자의 세션을 Aside 로 옮겼다가 지워 보고, 가능 여부와 이유를 돌려준다. */
export async function testHandoff(slot: Slot, site: SwapSite): Promise<{ ok: boolean; note: string }> {
  const r = await inJob(slot, [site], async () => {
    const f = await jobStore.getStore()?.ensure();
    return f ?? { ok: true };
  });
  if ("error" in r) return { ok: false, note: r.detail ?? "인계 실패" };
  return { ok: true, note: "사용자 세션을 Aside로 옮겨 로그인 확인 후 지우는 데 성공" };
}
