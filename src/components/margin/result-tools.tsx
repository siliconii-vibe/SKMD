"use client";
import * as Popover from "@radix-ui/react-popover";
import { Columns3, Copy, Download, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/inputs";
import type { FilterKey, SortKey } from "./margin-stats";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "input", label: "입력 순서" }, { value: "marginAsc", label: "마진 낮은 순" }, { value: "marginDesc", label: "마진 높은 순" }, { value: "sku", label: "SKU 순" },
];
const FILTER_LABEL: Record<Exclude<FilterKey, "all">, string> = { loss: "적자만", missing: "공급가 누락만", noIdeal: "적정재고 0만", error: "실패만" };

type Props = {
  filter: FilterKey; onFilter: (f: FilterKey) => void; query: string; onQuery: (q: string) => void; sort: SortKey; onSort: (s: SortKey) => void;
  onCopy: () => void; onDownload: () => void; exporting: boolean; onResetCols: () => void; pageOnly: boolean;
};

/** 결과 표 위 얇은 도구줄: 지금 걸린 필터 · 검색 · 정렬 · 표 복사 · 엑셀 · 열 설정 */
export function ResultTools(p: Props) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {p.filter !== "all" && (
          <span className="inline-flex h-8 items-center gap-1 rounded-pill bg-accent-soft pr-1 pl-3 text-xs font-semibold text-text">
            {FILTER_LABEL[p.filter]}
            <button type="button" aria-label="필터 지우기" onClick={() => p.onFilter("all")} className="inline-flex size-6 items-center justify-center rounded-pill text-muted transition-colors duration-(--dur-fast) hover:bg-border hover:text-text"><X size={12} aria-hidden /></button>
          </span>
        )}
        <span className="inline-flex w-44"><Input sm value={p.query} onChange={(e) => p.onQuery(e.target.value)} onClear={() => p.onQuery("")} placeholder="코드·상품명 검색" aria-label="코드·상품명 검색" /></span>
        <Select sm aria-label="정렬" value={p.sort} onChange={(e) => p.onSort(e.target.value as SortKey)}>
          {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        <span className="ml-auto flex items-center gap-1">
          <Popover.Root>
            <Popover.Trigger asChild><Button size="icon-sm" variant="ghost" aria-label="열 보기 설정" title="열 보기 설정"><Columns3 size={15} aria-hidden /></Button></Popover.Trigger>
            <Popover.Portal>
              <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(320px,100vw-32px)] space-y-3 rounded-card border border-border bg-surface p-4 shadow-pop">
                <p className="text-sm leading-[1.55] text-text-2">표 머리글을 끌어서 열 순서를 바꿀 수 있습니다. 키보드는 머리글에서 <b className="font-bold text-text">Alt + ← →</b> 입니다.</p>
                <Button size="sm" onClick={p.onResetCols}><RotateCcw size={13} aria-hidden />열 순서 초기화</Button>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <Button size="sm" variant="ghost" title="현재 열 순서로 모든 행을 복사합니다 (엑셀에 바로 붙여넣기)" onClick={p.onCopy}><Copy size={13} aria-hidden />표 복사</Button>
          <Button size="sm" variant="ghost" loading={p.exporting} title="현재 열 순서로 모든 행을 엑셀(.xlsx)로 내려받습니다" onClick={p.onDownload}><Download size={13} aria-hidden />엑셀</Button>
        </span>
      </div>
      {p.pageOnly && <p className="text-xs text-muted">걸러보기·정렬은 지금 보는 쪽 안에서만 적용됩니다.</p>}
    </div>
  );
}
