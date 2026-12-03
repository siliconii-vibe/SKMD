"use client";
import * as Popover from "@radix-ui/react-popover";
import { ChevronsDownUp, Columns3, Copy, Download, ListChecks, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/inputs";
import { cn } from "@/lib/utils";
import type { FilterKey, SortKey } from "./margin-stats";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "input", label: "입력 순서" }, { value: "marginAsc", label: "마진 낮은 순" }, { value: "marginDesc", label: "마진 높은 순" }, { value: "sku", label: "SKU 순" },
];
type Chip = { key: FilterKey; label: string; n: number | null };

type Props = {
  filter: FilterKey; onFilter: (f: FilterKey) => void; chips: Chip[];
  query: string; onQuery: (q: string) => void; sort: SortKey; onSort: (s: SortKey) => void;
  onCopy: () => void; onDownload: () => void; exporting: boolean; onResetCols: () => void;
  /** 펼쳐 둔 행이 있을 때만: 모두 접기 */
  onCollapseAll?: (() => void) | undefined;
  /** 전체조회 결과일 때: 전체 계산 */
  calc?: { running: boolean; onToggle: () => void } | undefined;
};

/** 표 위 도구줄: 필터 칩(개수) · 검색 · 정렬 · 열 설정 · 표 복사 · 엑셀 */
export function ResultTools(p: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-3">
      <div role="group" aria-label="표 걸러보기" className="flex flex-wrap items-center gap-1.5">
        {p.chips.map((c) => (
          <button key={c.key} type="button" aria-pressed={p.filter === c.key} onClick={() => p.onFilter(c.key)}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold transition-colors duration-(--dur-fast) focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]",
              p.filter === c.key ? "border-accent bg-accent text-on-accent" : "border-border bg-surface text-text-2 hover:border-border-strong hover:bg-row-hover hover:text-text")}>
            {c.label}{c.n !== null && <span className="tabular-nums opacity-80">{c.n.toLocaleString()}</span>}
          </button>
        ))}
      </div>
      <span className="ml-auto flex flex-wrap items-center gap-2">
        <span className="inline-flex w-44"><Input sm value={p.query} onChange={(e) => p.onQuery(e.target.value)} onClear={() => p.onQuery("")} placeholder="코드·상품명 검색" aria-label="코드·상품명 검색" /></span>
        <Select sm aria-label="정렬" value={p.sort} onChange={(e) => p.onSort(e.target.value as SortKey)}>
          {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        {p.onCollapseAll && <Button size="sm" variant="ghost" title="펼쳐 둔 행을 모두 접습니다" onClick={p.onCollapseAll}><ChevronsDownUp size={13} aria-hidden />모두 접기</Button>}
        {p.calc && (
          <Button size="sm" variant="secondary" title="전체조회로 들어온 번들의 공급가·마진을 차례로 계산합니다" onClick={p.calc.onToggle}>
            {p.calc.running ? <Square size={13} aria-hidden /> : <ListChecks size={13} aria-hidden />}{p.calc.running ? "계산 중지" : "전체 계산"}
          </Button>
        )}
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
  );
}
