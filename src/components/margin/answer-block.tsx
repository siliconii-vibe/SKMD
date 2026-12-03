"use client";
import * as React from "react";
import { ArrowDownWideNarrow, Copy, Download, ListChecks, RotateCcw, Square } from "lucide-react";
import { AnswerTable, type TableHandlers } from "./answer-table";
import { buildFacts, summarize, type Seg } from "./answer-facts";
import { Insights } from "./answer-insights";
import type { CalcCtx, Col } from "./margin-calc";
import { viewCodes, type FilterKey, type SortKey } from "./margin-stats";
import type { LookupProgress } from "./set-query";
import { Answer, SegText, Suggest } from "./thread-parts";
import type { Block, Resolved } from "./thread-types";

export type BlockHandlers = TableHandlers & {
  /** 이 답변의 표 보기(필터·정렬·검색)를 그 자리에서 바꾼다 */
  onPatch: (id: number, p: Partial<Pick<Block, "filter" | "sort" | "query">>) => void;
  /** 이 답변의 목록으로 새 질문을 쌓는다 ("적자만 보기" 같은 후속) */
  onAskView: (b: Block, label: string, v: { filter?: FilterKey; sort?: SortKey }) => void;
  onRetry: (b: Block, codes: string[]) => void;
  onPage: (b: Block, n: number) => void;
  onSelect: (b: Block, cd: string | null) => void;
  onCopy: (b: Block) => void; onDownload: (b: Block) => void;
  onCalcAll: () => void;
  /** 안내 답변의 제안 */
  onSuggest: (key: "example" | "lookup") => void;
};

type Props = {
  block: Block; r: Resolved | null; h: BlockHandlers;
  cols: Col[]; ctx: CalcCtx; showIdeal: boolean; useBrand: boolean; wide: boolean;
  selected: string | null; exporting: boolean; busy: boolean;
  lookup: { progress: LookupProgress | null; calcRunning: boolean };
};

function Bar({ done, total, label }: { done: number; total: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="flex items-center gap-3">
      <div className="h-1 flex-1 overflow-hidden rounded-pill bg-surface-2"><div className="h-full rounded-pill bg-accent transition-[width] duration-(--dur-base)" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <span className="text-xs text-muted tabular-nums">{done.toLocaleString()} / {total.toLocaleString()}</span>
    </div>
  );
}

/** 불러오는 중: 읽는 대상과 실제 진행(n/m건)만 보여 준다. 코드마다 끝났는지 칩으로 */
function FetchProgress({ r }: { r: Resolved }) {
  const done = r.codes.filter((c) => r.data[c]?.status === "ok" || r.data[c]?.status === "error").length;
  return (
    <div className="space-y-3" role="status" aria-live="polite">
      <p className="text-base text-text">CMS에서 구성품과 재고·판매량을 읽고, 스타일코리안 가격을 맞춰 보고 있어요.</p>
      <Bar done={done} total={r.codes.length} label="세트코드 불러오기" />
      <ul className="flex flex-wrap gap-1.5">
        {r.codes.slice(0, 40).map((c) => {
          const s = r.data[c]?.status;
          return (
            <li key={c} className={s === "error" ? "rounded-tile bg-danger-soft px-2 py-1 font-mono text-xs text-danger" : s === "ok" ? "rounded-tile bg-surface-2 px-2 py-1 font-mono text-xs text-text" : "skel rounded-tile px-2 py-1 font-mono text-xs text-muted"}>{c}</li>
          );
        })}
      </ul>
    </div>
  );
}

function Prose({ children }: { children: React.ReactNode }) {
  return <p className="text-md leading-relaxed text-text">{children}</p>;
}
const Sentences = ({ lines }: { lines: Seg[][] }) => (
  <Prose>{lines.map((l, i) => <React.Fragment key={i}>{i > 0 && " "}<SegText segs={l} /></React.Fragment>)}</Prose>
);

/** 질문 하나에 대한 답변: 진행 → 요약 문장 → 인사이트 카드 → 결과 표 → 후속 제안 칩 */
export function AnswerBlock({ block: b, r, h, cols, ctx, showIdeal, useBrand, wide, selected, exporting, busy, lookup }: Props) {
  const facts = React.useMemo(() => (r ? buildFacts(r.codes, r.data, ctx) : null), [r, ctx]);

  if (b.kind === "hint") {
    return (
      <Answer label="안내">
        <Prose>{b.hint}</Prose>
        <div className="flex flex-wrap gap-2">
          <Suggest onClick={() => h.onSuggest("example")}>예시 세트코드로 마진 보기</Suggest>
          <Suggest onClick={() => h.onSuggest("lookup")}>판매중 세트코드 전체 조회</Suggest>
        </div>
      </Answer>
    );
  }

  if (b.kind === "lookup" && !r) {
    const lk = b.lookup;
    if (lk?.status === "error") return <Answer label="전체조회 실패"><Prose>전체조회를 마치지 못했어요. {lk.error}</Prose></Answer>;
    const p = lookup.progress;
    return (
      <Answer label="전체조회 진행 중" busy>
        <div className="space-y-3" role="status" aria-live="polite">
          <p className="text-base text-text">스타일코리안 수기관리 상품과 CMS 세트상품을 맞춰 보고 있어요. 처음에는 몇 분 걸려요.</p>
          {p && p.total > 0 ? <Bar done={p.done} total={p.total} label="전체조회 진행" /> : <div aria-hidden className="h-1 overflow-hidden rounded-pill bg-surface-2"><div className="topbar-progress h-full w-1/3 rounded-pill" /></div>}
          <p className="text-sm text-text-2">{p?.phase ?? "시작합니다"}{p && p.total > 0 ? ` (${p.done}/${p.total} 페이지)` : ""} …</p>
        </div>
      </Answer>
    );
  }

  if (!r || !facts) return null;
  const loading = r.live && r.loading && b.kind === "fetch";
  const askFilter = (f: Exclude<FilterKey, "all">) => h.onAskView(b, f === "loss" ? "적자만 보기" : f === "missing" ? "단가 없는 구성품 보기" : f === "noIdeal" ? "적정재고 0만 보기" : "실패한 것만 보기", { filter: f });
  const retryCodes = facts.errors.map((x) => x.code);
  const table = (
    <AnswerTable r={r} cols={cols} ctx={ctx} useBrand={useBrand} wide={wide} filter={b.filter} sort={b.sort} query={b.query}
      onView={(v) => h.onPatch(b.id, v)} onPage={(n) => h.onPage(b, n)} selected={selected} onSelect={(cd) => h.onSelect(b, cd)}
      onCopy={() => h.onCopy(b)} onDownload={() => h.onDownload(b)} exporting={exporting}
      onDeal={h.onDeal} onPromo={h.onPromo} onBrand={h.onBrand} onMoveCol={h.onMoveCol} onResetCols={h.onResetCols} />
  );

  if (loading) {
    return <Answer label="불러오는 중" busy><FetchProgress r={r} />{table}</Answer>;
  }

  // 전체조회 결과: 이름·가격만 있는 행. 계산된 행이 생기면 그만큼만 사실을 말한다
  const computed = r.codes.filter((c) => { const e = r.data[c]; return e?.status === "ok" && e.row.cost != null; }).length;
  const calcBusy = lookup.calcRunning;
  const askChips = (
    <div className="flex flex-wrap gap-2">
      {retryCodes.length > 0 && <Suggest icon={<RotateCcw size={13} />} disabled={busy} onClick={() => h.onRetry(b, retryCodes)}>실패한 코드 {retryCodes.length}개 다시 시도</Suggest>}
      {b.kind === "lookup" && r.live && (
        <Suggest icon={calcBusy ? <Square size={13} /> : <ListChecks size={13} />} onClick={h.onCalcAll}>{calcBusy ? "계산 중지" : "전체 계산"}</Suggest>
      )}
      {facts.loss.length > 0 && b.filter !== "loss" && <Suggest onClick={() => h.onAskView(b, "적자만 보기", { filter: "loss" })}>적자만 보기</Suggest>}
      {facts.missing.length > 0 && b.filter !== "missing" && <Suggest onClick={() => h.onAskView(b, "단가 없는 구성품 보기", { filter: "missing" })}>단가 없는 구성품 보기</Suggest>}
      {facts.ok > 1 && b.sort !== "marginAsc" && <Suggest icon={<ArrowDownWideNarrow size={13} />} onClick={() => h.onAskView(b, "마진 낮은 순으로 보기", { sort: "marginAsc" })}>마진 낮은 순으로</Suggest>}
      <Suggest icon={<Download size={13} />} onClick={() => h.onDownload(b)}>엑셀로 받기</Suggest>
      <Suggest icon={<Copy size={13} />} onClick={() => h.onCopy(b)}>표 복사</Suggest>
    </div>
  );

  if (b.kind === "view") {
    const n = viewCodes(r.codes, r.data, ctx, { filter: b.filter, query: b.query, sort: "input" }).length;
    const lines: Seg[][] = [];
    const what = [b.filter === "loss" ? "적자" : b.filter === "missing" ? "공급가가 빠진" : b.filter === "noIdeal" ? "적정재고 0인" : b.filter === "error" ? "불러오지 못한" : "", b.query ? `“${b.query}”가 들어간` : ""].filter(Boolean).join(" ");
    if (what) lines.push(n === 0 ? [`${what} 번들은 없어요.`] : [`전체 `, { n: r.codes.length.toLocaleString() }, `개 중 ${what} 번들 `, { n: n.toLocaleString() }, "개를 추렸어요."]);
    if (b.sort !== "input") lines.push([b.sort === "marginAsc" ? "마진이 낮은 순으로" : b.sort === "marginDesc" ? "마진이 높은 순으로" : "SKU 순으로", " 정렬했어요."]);
    if (!lines.length) lines.push(["전체 ", { n: r.codes.length.toLocaleString() }, "개를 보여 드려요."]);
    return <Answer label="답변"><Sentences lines={lines} />{table}{askChips}</Answer>;
  }

  if (b.kind === "lookup") {
    const meta = b.lookup?.meta;
    const head: Seg[] = [...(meta?.brand ? [`[${meta.brand}] `] : []), "스타일코리안 수기관리 상품 ", { n: (meta?.skCount ?? 0).toLocaleString() }, "건 중 CMS 세트상품 ", { n: r.codes.length.toLocaleString() }, "건을 찾았어요.", ...(meta?.cmsCapped ? [" CMS 조회 한도로 일부가 빠졌을 수 있어요."] : [])];
    const lines: Seg[][] = [head];
    if (computed > 0) lines.push(["공급가·마진은 ", { n: computed.toLocaleString() }, "건 계산됐어요."], ...summarize(facts, { showIdeal }).slice(1));
    else lines.push(["행을 누르면 구성품과 공급가·마진을 불러오고, 전체 계산을 누르면 한꺼번에 채워요."]);
    return (
      <Answer label="전체조회 답변">
        <Sentences lines={lines} />
        {calcBusy && <Bar done={computed} total={r.codes.length} label="전체 계산" />}
        {computed > 0 && <Insights facts={facts} showIdeal={showIdeal} onOpen={(cd) => h.onSelect(b, cd)} onFilter={askFilter} onRetry={() => h.onRetry(b, retryCodes)} retryDisabled={busy} />}
        {table}{askChips}
      </Answer>
    );
  }

  return (
    <Answer label="답변">
      <Sentences lines={summarize(facts, { showIdeal })} />
      <Insights facts={facts} showIdeal={showIdeal} onOpen={(cd) => h.onSelect(b, cd)} onFilter={askFilter} onRetry={() => h.onRetry(b, retryCodes)} retryDisabled={busy} />
      {table}{askChips}
    </Answer>
  );
}
