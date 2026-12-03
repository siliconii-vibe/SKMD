import { calcRow, type CalcCtx } from "./margin-calc";
import { hasMissingCost, hasNoIdeal, isLoss } from "./margin-stats";
import type { Entry } from "./margin-types";

/** 답변에 쓰는 사실: 이미 있는 값(calcRow · 행 데이터)만 모은다. 새 기준은 만들지 않는다 */
export type Facts = {
  total: number; ok: number;
  errors: { code: string; message: string }[];
  loss: { code: string; margin: number }[];
  /** 공급가 누락: comps 는 단가가 없는 구성품 코드 (비어 있으면 공급가를 구하지 못한 것) */
  missing: { code: string; comps: string[] }[];
  noIdeal: string[];
};

export function buildFacts(codes: string[], data: Record<string, Entry>, ctx: CalcCtx): Facts {
  const f: Facts = { total: codes.length, ok: 0, errors: [], loss: [], missing: [], noIdeal: [] };
  for (const code of codes) {
    const e = data[code];
    // 오류 문구 끝의 "(코드)" 는 코드를 이미 말하므로 뺀다
    if (e?.status === "error") { f.errors.push({ code, message: e.message.endsWith(` (${code})`) ? e.message.slice(0, -(code.length + 3)) : e.message }); continue; }
    if (e?.status !== "ok") continue;
    f.ok++;
    const m = calcRow(ctx, e.row).margin;
    if (isLoss(m) && m != null) f.loss.push({ code, margin: m });
    if (hasMissingCost(e.row)) f.missing.push({ code, comps: e.row.costMissing ?? [] });
    if (hasNoIdeal(e.row)) f.noIdeal.push(code);
  }
  return f;
}

/** 한국어 토픽 조사: 코드 끝 소리로 가른다 (숫자 0·1·3·6·7·8 과 글자 l·m·n·r 은 받침 있음) */
export function topic(code: string): string {
  const c = code.slice(-1).toLowerCase();
  if (/[가-힣]/.test(c)) return (c.charCodeAt(0) - 0xac00) % 28 === 0 ? "는" : "은";
  return /[013678lmnr]/.test(c) ? "은" : "는";
}

/** 요약 문장 조각: 문자열 · 강조할 숫자 · 강조할 코드 */
export type Seg = string | { n: string } | { code: string };

const MAX_NAMED = 2;
const num = (n: number): Seg => ({ n: n.toLocaleString() });

/** 규칙 기반 요약 문장 (LLM 없음). 값이 있는 것만 말한다 */
export function summarize(f: Facts, o: { showIdeal: boolean }): Seg[][] {
  const out: Seg[][] = [];
  if (f.ok === 0) out.push([num(f.total), "개를 모두 불러오지 못했어요."]);
  else if (f.errors.length === 0) out.push([num(f.total), "개를 모두 불러왔어요."]);
  else out.push([num(f.total), "개 중 ", num(f.ok), "개를 불러왔어요."]);
  if (f.ok > 0) {
    if (f.loss.length === 0) out.push(["적자 번들은 없어요."]);
    else out.push(["적자 번들이 ", num(f.loss.length), "개 있어요: ", ...f.loss.slice(0, 3).flatMap((x, i) => (i ? [", ", { code: x.code }] : [{ code: x.code }])), f.loss.length > 3 ? ` 외 ${f.loss.length - 3}개` : "", "."]);
  }
  for (const m of f.missing.slice(0, MAX_NAMED)) {
    out.push(m.comps.length
      ? [{ code: m.code }, `${topic(m.code)} 구성품 `, num(m.comps.length), "개의 단가가 없어 마진이 실제보다 높게 보일 수 있어요."]
      : [{ code: m.code }, `${topic(m.code)} 공급가를 구하지 못했어요.`]);
  }
  if (f.missing.length > MAX_NAMED) out.push(["공급가가 빠진 번들이 ", num(f.missing.length - MAX_NAMED), "개 더 있어요."]);
  for (const x of f.errors.slice(0, MAX_NAMED)) out.push([{ code: x.code }, `${topic(x.code)} 불러오지 못했어요. ${x.message}`]);
  if (f.errors.length > MAX_NAMED) out.push(["불러오지 못한 코드가 ", num(f.errors.length - MAX_NAMED), "개 더 있어요."]);
  if (o.showIdeal && f.noIdeal.length) out.push(["적정재고가 0인 번들이 ", num(f.noIdeal.length), "개 있어요."]);
  return out;
}
