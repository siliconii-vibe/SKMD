"use client";
import { CircleAlert } from "lucide-react";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { cn, fmtInt } from "@/lib/utils";
import { calcRow, type CalcCtx } from "./margin-calc";
import { hasMissingCost, hasNoIdeal, isLoss } from "./margin-stats";
import { ExpandedRow } from "./margin-expand";
import { MarginValue } from "./margin-parts";
import { PAGE_SIZE, type Entry } from "./margin-types";

type Props = {
  view: string[]; total: number; data: Record<string, Entry>; page: number; pages: number; onPage: (p: number) => void;
  ctx: CalcCtx; open: ReadonlySet<string>; onToggle: (cd: string) => void; onFill: (cd: string) => void; className?: string;
};

/** 모바일: 행 대신 카드 목록. 카드를 누르면 카드 아래로 구성품이 펼쳐진다 */
export function MarginCards({ view, total, data, page, pages, onPage, ctx, open, onToggle, onFill, className }: Props) {
  return (
    <div className={cn("overflow-hidden rounded-card border border-border bg-surface shadow-card", className)}>
      {view.length === 0 && <EmptyState small title="조건에 맞는 번들이 없습니다" desc="필터나 검색어를 바꿔 보세요." />}
      <ul className="divide-y divide-border">
        {view.map((cd, idx) => {
          const e = data[cd];
          const fade = { animationDelay: `calc(var(--dur-stagger) * ${idx % 10})` };
          if (e?.status === "ok") {
            const r = e.row, c = calcRow(ctx, r);
            const flags = [isLoss(c.margin) ? "적자" : "", hasMissingCost(r) ? "공급가 누락" : "", hasNoIdeal(r) ? "적정재고 0" : ""].filter(Boolean);
            return (
              <li key={cd + ":ok"} className="fade-in" style={fade}>
                <button type="button" aria-expanded={open.has(cd)} onClick={() => onToggle(cd)} className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors duration-(--dur-fast) hover:bg-row-hover">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted">{r.sku}</span>
                    {flags.length > 0 && <span className="text-2xs font-semibold text-danger">{flags.join(" · ")}</span>}
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold text-text">{r.name}</span>
                  <span className="grid grid-cols-3 gap-2 text-xs text-muted">
                    <span className="flex flex-col gap-0.5">마진<MarginValue margin={c.margin} /></span>
                    <span className="flex flex-col gap-0.5">쿠폰적용가<span className="text-sm font-semibold text-text tabular-nums">{fmtInt(c.coupon) || "-"}</span></span>
                    <span className="flex flex-col gap-0.5">공급가<span className="text-sm font-semibold text-text tabular-nums">{r.cost != null ? fmtInt(r.cost) : r.filling || r.costing ? <Skeleton className="mt-1 w-12" /> : "-"}</span></span>
                  </span>
                </button>
                {open.has(cd) && <div className="border-t border-border bg-surface-2"><ExpandedRow row={r} onFill={onFill} /></div>}
              </li>
            );
          }
          if (e?.status === "error") {
            return (
              <li key={cd + ":err"} className="fade-in bg-danger-soft" style={fade}>
                <button type="button" disabled className="flex w-full flex-col gap-1 px-4 py-3 text-left">
                  <span className="font-mono text-xs text-danger">{cd}</span>
                  <span className="inline-flex items-center gap-2 text-sm text-danger"><CircleAlert size={14} aria-hidden /><b className="font-semibold">불러오지 못했습니다</b></span>
                </button>
              </li>
            );
          }
          return (
            <li key={cd + ":wait"} className={cn("flex flex-col gap-2 px-4 py-3")}>
              <span className="font-mono text-xs text-muted">{cd}</span>
              <Skeleton className="w-3/4" />
              <Skeleton className="w-1/2" />
              <span className="visually-hidden">불러오는 중입니다</span>
            </li>
          );
        })}
      </ul>
      <Pagination page={page} pages={pages} total={total} size={PAGE_SIZE} onPage={onPage} />
    </div>
  );
}
