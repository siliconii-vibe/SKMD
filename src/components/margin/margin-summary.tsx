"use client";
import * as Popover from "@radix-ui/react-popover";
import { Columns3, Copy, Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/inputs";
import { cn } from "@/lib/utils";
import type { FilterKey, SortKey, Stats } from "./margin-stats";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "input", label: "입력 순서" }, { value: "marginAsc", label: "마진 낮은 순" }, { value: "marginDesc", label: "마진 높은 순" }, { value: "sku", label: "SKU 순" },
];

type Props = {
  stats: Stats; loading: boolean; showIdeal: boolean;
  filter: FilterKey; onFilter: (f: FilterKey) => void; query: string; onQuery: (q: string) => void; sort: SortKey; onSort: (s: SortKey) => void;
  onCopy: () => void; onDownload: () => void; exporting: boolean; pageOnly: boolean; onResetCols: () => void;
  /** 실패한 코드만 입력창에 다시 담기 (실패가 있고 불러오는 중이 아닐 때만 준다) */
  onRetryFailed: (() => void) | null;
};

type Chip = { key: FilterKey; label: string; n: number; dot: string };

/** 결과 위 얇은 요약 줄: 불러온 수 · 적자 · 공급가 누락 · (적정재고 0) · 실패를 세고, 누르면 그 행만 걸러 본다. 오른쪽은 검색 · 정렬 · 내보내기 */
export function MarginSummary(p: Props) {
  const { stats } = p;
  const chips: Chip[] = [
    { key: "all", label: "불러온", n: stats.ok, dot: "bg-text-2" },
    { key: "loss", label: "적자", n: stats.loss, dot: "bg-danger" },
    { key: "missing", label: "공급가 누락", n: stats.missing, dot: "bg-warning" },
    ...(p.showIdeal ? [{ key: "noIdeal" as const, label: "적정재고 0", n: stats.noIdeal, dot: "bg-warning" }] : []),
    { key: "error", label: "실패", n: stats.error, dot: "bg-danger" },
  ];
  const done = stats.ok + stats.error;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div role="group" aria-label="걸러보기" className="flex flex-wrap items-center gap-1">
          {chips.map((c) => {
            const on = p.filter === c.key;
            return (
              <button key={c.key} type="button" aria-pressed={on} title={c.key === "all" ? "전체 보기" : on ? "다시 누르면 전체로 돌아갑니다" : "누르면 이 행만 봅니다"}
                onClick={() => p.onFilter(on ? "all" : c.key)}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-xs transition-colors duration-(--dur-fast) focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]",
                  on ? "bg-accent-soft font-semibold text-text" : "text-text-2 hover:bg-row-hover", c.n === 0 && !on && "text-muted")}>
                <span aria-hidden className={cn("size-1.5 rounded-pill", c.n > 0 || on ? c.dot : "bg-border-strong")} />
                {c.label}
                <span className={cn("tabular-nums", c.n > 0 && c.key !== "all" ? "font-bold text-text" : "font-semibold")}>
                  {c.key === "all" ? `${c.n.toLocaleString()} / ${stats.total.toLocaleString()}` : c.n.toLocaleString()}
                </span>
              </button>
            );
          })}
          {p.onRetryFailed && <Button size="sm" variant="ghost" onClick={p.onRetryFailed}><RotateCcw size={13} aria-hidden />실패한 코드만 다시 담기</Button>}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="inline-flex w-48"><Input sm value={p.query} onChange={(e) => p.onQuery(e.target.value)} onClear={() => p.onQuery("")} placeholder="코드·상품명 검색" aria-label="코드·상품명 검색" /></span>
          <Select sm aria-label="정렬" value={p.sort} onChange={(e) => p.onSort(e.target.value as SortKey)}>
            {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Button size="sm" title="현재 열 순서로 모든 행을 복사합니다 (엑셀에 바로 붙여넣기)" onClick={p.onCopy}><Copy size={13} aria-hidden />표 복사</Button>
          <Button size="sm" loading={p.exporting} title="현재 열 순서로 모든 행을 엑셀(.xlsx)로 내려받습니다" onClick={p.onDownload}><Download size={13} aria-hidden />엑셀</Button>
          <Popover.Root>
            <Popover.Trigger asChild><Button size="icon-sm" variant="ghost" aria-label="열 보기 설정" title="열 보기 설정"><Columns3 size={15} aria-hidden /></Button></Popover.Trigger>
            <Popover.Portal>
              <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(320px,100vw-32px)] space-y-3 rounded-card border border-border bg-surface p-4 shadow-pop">
                <p className="text-sm leading-[1.55] text-text-2">표 머리글을 끌어서 열 순서를 바꿀 수 있습니다. 키보드는 머리글에서 <b className="font-bold text-text">Alt + ← →</b> 입니다.</p>
                <Button size="sm" onClick={p.onResetCols}><RotateCcw size={13} aria-hidden />열 순서 초기화</Button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
      {p.loading && (
        <div role="progressbar" aria-label="세트코드 불러오기" aria-valuemin={0} aria-valuemax={stats.total} aria-valuenow={done} className="flex items-center gap-3">
          <div className="h-1 flex-1 overflow-hidden rounded-pill bg-surface-2"><div className="h-full rounded-pill bg-accent transition-[width] duration-(--dur-base)" style={{ width: `${stats.total ? (done / stats.total) * 100 : 0}%` }} /></div>
          <span className="text-xs text-muted tabular-nums">{done.toLocaleString()} / {stats.total.toLocaleString()}건 완료</span>
        </div>
      )}
      {p.pageOnly && <p className="text-xs text-muted">걸러보기·정렬은 지금 보는 쪽 안에서만 적용됩니다.</p>}
    </div>
  );
}
