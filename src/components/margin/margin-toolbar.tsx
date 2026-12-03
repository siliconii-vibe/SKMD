"use client";
import { ChevronsDown, ChevronsUp, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/inputs";
import { cn } from "@/lib/utils";
import type { FilterKey, SortKey, Stats } from "./margin-stats";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "input", label: "입력 순서" }, { value: "marginAsc", label: "마진 낮은 순" }, { value: "marginDesc", label: "마진 높은 순" }, { value: "sku", label: "SKU 순" },
];

type Props = {
  stats: Stats; filter: FilterKey; onFilter: (f: FilterKey) => void; query: string; onQuery: (q: string) => void; sort: SortKey; onSort: (s: SortKey) => void;
  onExpandAll: () => void; onCollapseAll: () => void; onCopy: () => void; onDownload: () => void; exporting: boolean; pageOnly: boolean;
};

/** 결과 위 도구줄: 걸러보기 칩 · 검색 · 정렬 · 펼치기 · 복사 · 엑셀 */
export function MarginToolbar(p: Props) {
  const chips: { key: FilterKey; label: string; n: number | null }[] = [
    { key: "all", label: "전체", n: p.stats.total }, { key: "low", label: "마진 낮음", n: p.stats.low },
    { key: "missing", label: "공급가 누락", n: p.stats.missing }, { key: "error", label: "실패", n: p.stats.error },
  ];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="걸러보기" className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <button key={c.key} type="button" aria-pressed={p.filter === c.key} onClick={() => p.onFilter(c.key)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold transition-colors duration-(--dur-fast)",
                p.filter === c.key ? "border-accent bg-accent text-on-accent" : "border-border bg-surface text-text-2 hover:border-accent hover:text-accent")}>
              {c.label}<span className="tabular-nums">{c.n?.toLocaleString()}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="inline-flex w-48"><Input sm value={p.query} onChange={(e) => p.onQuery(e.target.value)} onClear={() => p.onQuery("")} placeholder="코드·상품명 검색" aria-label="코드·상품명 검색" /></span>
          <Select sm aria-label="정렬" value={p.sort} onChange={(e) => p.onSort(e.target.value as SortKey)}>
            {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={p.onExpandAll}><ChevronsDown size={13} aria-hidden />구성품 모두 펼치기</Button>
        <Button size="sm" variant="ghost" onClick={p.onCollapseAll}><ChevronsUp size={13} aria-hidden />모두 접기</Button>
        {p.pageOnly && <span className="text-xs text-muted">걸러보기·정렬은 지금 보는 쪽 안에서만 적용됩니다.</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" title="현재 열 순서로 모든 행을 복사합니다 (엑셀에 바로 붙여넣기)" onClick={p.onCopy}><Copy size={13} aria-hidden />표 복사</Button>
          <Button size="sm" loading={p.exporting} title="현재 열 순서로 모든 행을 엑셀(.xlsx)로 내려받습니다" onClick={p.onDownload}><Download size={13} aria-hidden />엑셀 다운로드</Button>
        </div>
      </div>
    </div>
  );
}
