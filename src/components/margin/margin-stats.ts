import { calcRow, type CalcCtx } from "./margin-calc";
import type { Entry, Row } from "./margin-types";

export type FilterKey = "all" | "low" | "missing" | "error";
export type SortKey = "input" | "marginAsc" | "marginDesc" | "sku";

/** 공급가를 구하지 못한 행: 단가 없는 구성품이 있거나, 계산을 시도했는데 공급가가 비어 있다 */
const hasMissingCost = (r: Row): boolean =>
  (r.costMissing?.length ?? 0) > 0 || (r.cost == null && !r.filling && !r.costing && (!r.partial || !!r.costTried));

const marginOf = (e: Entry | undefined, ctx: CalcCtx): number | null => (e?.status === "ok" ? calcRow(ctx, e.row).margin : null);
/** 마진이 기준(비율)보다 낮은지 */
export const isLowMargin = (m: number | null, low: number): boolean => m != null && m < low;

export type Stats = { total: number; ok: number; error: number; avg: number | null; low: number; missing: number };

/** 상단 요약 숫자: 이미 있는 계산(calcRow)으로만 구한다 */
export function computeStats(codes: string[], data: Record<string, Entry>, ctx: CalcCtx, low: number): Stats {
  let ok = 0, error = 0, lowN = 0, missing = 0, sum = 0, n = 0;
  for (const cd of codes) {
    const e = data[cd];
    if (e?.status === "error") error++;
    if (e?.status !== "ok") continue;
    ok++;
    if (hasMissingCost(e.row)) missing++;
    const m = marginOf(e, ctx);
    if (m != null && Number.isFinite(m)) { sum += m; n++; if (isLowMargin(m, low)) lowN++; }
  }
  return { total: codes.length, ok, error, avg: n ? sum / n : null, low: lowN, missing };
}

type View = { filter: FilterKey; query: string; sort: SortKey; low: number };

/** 보이는 쪽의 세트코드를 필터 · 검색 · 정렬한다 */
export function viewCodes(codes: string[], data: Record<string, Entry>, ctx: CalcCtx, v: View): string[] {
  const q = v.query.trim().toLowerCase();
  const keep = codes.filter((cd) => {
    const e = data[cd];
    if (v.filter === "error" && e?.status !== "error") return false;
    if (v.filter === "low" && !isLowMargin(marginOf(e, ctx), v.low)) return false;
    if (v.filter === "missing" && !(e?.status === "ok" && hasMissingCost(e.row))) return false;
    if (!q) return true;
    return cd.toLowerCase().includes(q) || (e?.status === "ok" && e.row.name.toLowerCase().includes(q));
  });
  if (v.sort === "input") return keep;
  if (v.sort === "sku") return [...keep].sort((a, b) => a.localeCompare(b));
  const dir = v.sort === "marginAsc" ? 1 : -1;
  const val = (cd: string) => marginOf(data[cd], ctx);
  return [...keep].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1; // 마진을 모르는 행은 항상 아래
    if (y == null) return -1;
    return (x - y) * dir;
  });
}
