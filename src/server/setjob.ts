import "server-only";
// 세트코드 전체조회: 스타일코리안 어드민(수기관리 Y, 판매중 Y/N 선택) ∩ CMS 세트상품.
// 오래 걸려서 백그라운드 작업으로 돌리고 화면이 진행률을 폴링한다. 작업은 사용자(세션)별로 하나씩.
import { isFail, jobStore, type Fail } from "./aside";
import { inJob } from "./swap";
import * as C from "./cms";
import * as K from "./sk";
import type { Ctx } from "./guard";
import { isErrorCode, type ErrorCode } from "@/shared/errors";
import type { SetJobRow, SetJobState } from "@/shared/types";

type Job = {
  state: "running" | "done" | "error"; phase: string; done: number; total: number; onSale: string; brand: string | null;
  rows: SetJobRow[] | null; error: ErrorCode | null; skCount?: number; cmsCount?: number; cmsCapped?: boolean;
};
const jobs = ((globalThis as unknown as { __bmJobs?: Map<string, Job> }).__bmJobs ??= new Map<string, Job>());

class JobFail extends Error {
  constructor(public readonly code: ErrorCode) { super(code); }
}
const must = <T,>(r: T | Fail): T => { if (isFail(r)) throw new JobFail(isErrorCode(r.error) ? r.error : "BROWSER"); return r; };

async function runSetJob(ctx: Ctx, onSale: string, brand: string | null): Promise<void> {
  const j: Job = { state: "running", phase: "CMS 세트상품 목록 확인", done: 0, total: 0, onSale, brand, rows: null, error: null };
  jobs.set(ctx.key, j);
  try {
    if (brand) { // 브랜드별: 스타일코리안 브랜드 검색(수기관리 Y) → CMS에서 세트상품인지 확인 (CMS 전체를 훑지 않아 빠르다)
      j.phase = "스타일코리안 브랜드 상품 읽기";
      const sk = must(await K.listManual(ctx, onSale, (d, t) => { j.done = d; j.total = t; }, brand, "brand"));
      const want = brand.toLowerCase();
      const mine = sk.rows.filter((r) => { const m = /^\[([^\]]+)\]/.exec(r.name); return !m || (m[1] ?? "").trim().toLowerCase() === want; }); // 이름 앞 [브랜드]가 다른 브랜드면 제외
      j.phase = "CMS 세트상품 여부 확인"; j.done = 0; j.total = 0;
      const fl = must(await C.setFlags(ctx, mine.map((r) => r.sku)));
      const set = new Set(fl.set);
      j.rows = mine.filter((r) => set.has(r.sku.toLowerCase())); j.skCount = mine.length; j.cmsCount = fl.set.length; j.cmsCapped = false;
    } else {
      const cs = must(await C.setCodeSet(ctx));
      j.phase = "스타일코리안 수기관리 상품 읽기";
      const sk = must(await K.listManual(ctx, onSale, (d, t) => { j.done = d; j.total = t; }, null, null));
      j.rows = sk.rows.filter((r) => cs.set.has(r.sku.toLowerCase())); j.skCount = sk.rows.length; j.cmsCount = cs.set.size; j.cmsCapped = !!cs.capped;
    }
    j.state = "done";
  } catch (e) {
    j.state = "error";
    j.error = e instanceof JobFail ? e.code : "BROWSER";
  }
}

export function startSetJob(ctx: Ctx, onSale: string, brand: string | null): { started: true } | Fail {
  const cur = jobs.get(ctx.key);
  if (cur && cur.state === "running") return { error: "BUSY" };
  // 요청 처리 작업(inJob)이 끝나도 계속 도는 백그라운드 작업이므로, 요청의 작업 범위에서 떼어 내 별도 작업으로 대기열에 넣는다.
  // 이 작업이 도는 동안 대기열을 점유하고 그 시작과 끝에서 이 사용자의 세션을 Aside 에 넣고 지운다.
  jobStore.exit(() => { void inJob(ctx.slot, ["cms", "sk"], () => runSetJob(ctx, onSale, brand).then(() => ({ ok: true }))); });
  return { started: true };
}

export function getSetJob(key: string): SetJobState {
  const j = jobs.get(key);
  if (!j) return { state: "none" };
  const base = { phase: j.phase, done: j.done, total: j.total, onSale: j.onSale, brand: j.brand };
  if (j.state === "running") return { state: "running", ...base, ...(j.skCount !== undefined ? { skCount: j.skCount } : {}) };
  if (j.state === "error") return { state: "error", ...base, err: j.error ?? "BROWSER" };
  return { state: "done", ...base, rows: j.rows ?? [], skCount: j.skCount ?? 0, cmsCount: j.cmsCount ?? 0, cmsCapped: !!j.cmsCapped };
}

// 스타일코리안 브랜드 목록(30분 보관)
const brandCache = ((globalThis as unknown as { __bmBrands?: Map<string, { at: number; rows: string[] }> }).__bmBrands ??= new Map());
export async function searchBrands(ctx: Ctx, q: string): Promise<{ rows: { nm: string }[] } | Fail> {
  const query = q.trim().toLowerCase();
  if (!query) return { rows: [] };
  let c = brandCache.get(ctx.key);
  if (!c || Date.now() - c.at > 30 * 60 * 1000) {
    const b = await K.brands(ctx);
    if (isFail(b)) return b;
    c = { at: Date.now(), rows: b.rows };
    brandCache.set(ctx.key, c);
  }
  return { rows: c.rows.filter((n) => n.toLowerCase().includes(query)).slice(0, 30).map((nm) => ({ nm })) };
}
