import { calcRow, type CalcCtx } from "./margin-calc";
import { hasMissingCost, hasNoIdeal, isLoss } from "./margin-stats";
import type { Entry } from "./margin-types";

/** 대시보드에 쓰는 사실: 이미 있는 값(calcRow · 행 데이터)을 세기만 한다. 새 기준은 만들지 않는다 */
export type RowFact = { code: string; name: string; margin: number | null; disc: number | null };
export type Facts = {
  total: number; ok: number;
  errors: { code: string; message: string }[];
  loss: { code: string; margin: number }[];
  /** 공급가 누락: comps 는 단가가 없는 구성품 코드 (비어 있으면 공급가를 구하지 못한 것) */
  missing: { code: string; comps: string[] }[];
  noIdeal: string[];
  /** 불러온 행별 계산 결과 (차트용) */
  rows: RowFact[];
  /** 행별 마진(쿠폰적용가 대비)의 단순 평균과 그 행 수. 공급가 누락 번들(단가 없는 구성품이 있어 마진이 부풀려짐)은 뺀다. 없으면 null */
  avg: number | null; avgN: number;
};

export function buildFacts(codes: string[], data: Record<string, Entry>, ctx: CalcCtx): Facts {
  const f: Facts = { total: codes.length, ok: 0, errors: [], loss: [], missing: [], noIdeal: [], rows: [], avg: null, avgN: 0 };
  let sum = 0;
  for (const code of codes) {
    const e = data[code];
    // 오류 문구 끝의 "(코드)" 는 코드를 이미 말하므로 뺀다
    if (e?.status === "error") { f.errors.push({ code, message: e.message.endsWith(` (${code})`) ? e.message.slice(0, -(code.length + 3)) : e.message }); continue; }
    if (e?.status !== "ok") continue;
    f.ok++;
    const c = calcRow(ctx, e.row);
    const m = c.margin != null && Number.isFinite(c.margin) ? c.margin : null;
    const d = c.disc != null && Number.isFinite(c.disc) ? c.disc : null;
    f.rows.push({ code, name: e.row.name, margin: m, disc: d });
    if (isLoss(m) && m != null) f.loss.push({ code, margin: m });
    if (hasMissingCost(e.row)) f.missing.push({ code, comps: e.row.costMissing ?? [] });
    else if (m != null) { sum += m; f.avgN++; }
    if (hasNoIdeal(e.row)) f.noIdeal.push(code);
  }
  if (f.avgN > 0) f.avg = sum / f.avgN;
  return f;
}

/** 한국어 토픽 조사: 코드 끝 소리로 가른다 (숫자 0·1·3·6·7·8 과 글자 l·m·n·r 은 받침 있음) */
export function topic(code: string): string {
  const c = code.slice(-1).toLowerCase();
  if (/[가-힣]/.test(c)) return (c.charCodeAt(0) - 0xac00) % 28 === 0 ? "는" : "은";
  return /[013678lmnr]/.test(c) ? "은" : "는";
}

/** 마진율 분포의 한 구간 (10%p 묶음은 보기 위한 것일 뿐 기준이 아니다) */
export type Bin = { lo: number; hi: number; count: number; codes: string[] };
const BIN_MIN = -10; // -100% 이하는 맨 아래 구간에 함께 센다
const BIN_MAX = 9; // 90% 이상(100% 포함)

export function histogram(rows: RowFact[]): Bin[] {
  const idxs = rows.flatMap((r) => (r.margin == null ? [] : [{ code: r.code, i: Math.max(BIN_MIN, Math.min(BIN_MAX, Math.floor(r.margin * 10))) }]));
  if (!idxs.length) return [];
  const lo = Math.min(...idxs.map((x) => x.i)), hi = Math.max(...idxs.map((x) => x.i));
  const bins: Bin[] = [];
  for (let i = lo; i <= hi; i++) bins.push({ lo: i * 10, hi: i * 10 + 10, count: 0, codes: [] });
  for (const x of idxs) { const b = bins[x.i - lo]; if (b) { b.count++; b.codes.push(x.code); } }
  return bins;
}

/** 마진이 낮은 순으로 n개 (마진을 모르는 행은 뺀다). 표시용 자르기일 뿐이다 */
export function lowestMargins(rows: RowFact[], n: number): { code: string; name: string; margin: number }[] {
  return rows.flatMap((r) => (r.margin == null ? [] : [{ code: r.code, name: r.name, margin: r.margin }])).sort((a, b) => a.margin - b.margin).slice(0, n);
}
