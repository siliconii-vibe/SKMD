"use client";
import { cn } from "@/lib/utils";
import type { CalcCtx, Col } from "./margin-calc";
import { MarginCards } from "./margin-cards";
import { MarginGrid } from "./margin-grid";
import type { FilterKey, SortKey } from "./margin-stats";
import { ResultTools } from "./result-tools";
import type { Resolved } from "./thread-types";

export type TableHandlers = {
  onDeal: (sku: string) => void; onPromo: (sku: string, v: number | null) => void; onBrand: (sku: string, v: number | null) => void;
  onMoveCol: (id: string, to: string, after: boolean) => void; onResetCols: () => void;
};
type Props = TableHandlers & {
  r: Resolved; cols: Col[]; ctx: CalcCtx; useBrand: boolean; wide: boolean;
  filter: FilterKey; sort: SortKey; query: string;
  onView: (v: { filter?: FilterKey; sort?: SortKey; query?: string }) => void;
  onPage: (n: number) => void; selected: string | null; onSelect: (cd: string | null) => void;
  onCopy: () => void; onDownload: () => void; exporting: boolean;
};

/** 답변 안의 결과 표: 도구줄 + (넓으면 표, 좁으면 카드) */
export function AnswerTable(p: Props) {
  const { r } = p;
  return (
    <div className="space-y-2">
      <ResultTools filter={p.filter} onFilter={(f) => p.onView({ filter: f })} query={p.query} onQuery={(q) => p.onView({ query: q })} sort={p.sort} onSort={(s) => p.onView({ sort: s })}
        onCopy={p.onCopy} onDownload={p.onDownload} exporting={p.exporting} onResetCols={p.onResetCols}
        pageOnly={r.pages > 1 && (p.filter !== "all" || p.query !== "" || p.sort !== "input")} />
      {p.wide ? (
        <MarginGrid className={cn("max-h-[min(34rem,70dvh)]")} view={r.view} total={r.codes.length} data={r.data} page={r.page} pages={r.pages} onPage={p.onPage}
          cols={p.cols} ctx={p.ctx} siteLabel={String(p.ctx.site)} useBrand={p.useBrand} selected={p.selected} onSelect={p.onSelect}
          onDeal={p.onDeal} onPromo={p.onPromo} onBrand={p.onBrand} onMoveCol={p.onMoveCol} />
      ) : (
        <MarginCards view={r.view} total={r.codes.length} data={r.data} page={r.page} pages={r.pages} onPage={p.onPage} ctx={p.ctx} onSelect={p.onSelect} />
      )}
    </div>
  );
}
