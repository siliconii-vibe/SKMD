"use client";
import { cn } from "@/lib/utils";
import type { FilterKey, Stats } from "./margin-stats";

type Tile = { key: FilterKey; label: string; value: string; sub: string; tone: "neutral" | "warning" | "danger" | "success"; pick: boolean };

/** 결과 요약 숫자 칸: 마진 낮음·공급가 누락·실패는 누르면 그 행만 걸러 본다 */
export function MarginSummary({ stats, low, filter, onFilter }: { stats: Stats; low: number; filter: FilterKey; onFilter: (f: FilterKey) => void }) {
  const tiles: Tile[] = [
    { key: "all", label: "불러온 번들", value: `${stats.ok.toLocaleString()} / ${stats.total.toLocaleString()}`, sub: stats.error ? `실패 ${stats.error.toLocaleString()}건 포함` : "건", tone: "neutral", pick: true },
    { key: "all", label: "평균 마진율", value: stats.avg == null ? "-" : (stats.avg * 100).toFixed(1) + "%", sub: stats.avg == null ? "공급가가 있는 번들이 없습니다" : "공급가를 구한 번들 기준", tone: stats.avg != null && stats.avg < low / 100 ? "warning" : "success", pick: false },
    { key: "low", label: "마진 낮은 번들", value: stats.low.toLocaleString(), sub: `${low}% 미만`, tone: stats.low ? "warning" : "neutral", pick: true },
    { key: "missing", label: "공급가 누락", value: stats.missing.toLocaleString(), sub: "단가 없는 구성품 포함", tone: stats.missing ? "danger" : "neutral", pick: true },
  ];
  const text = { neutral: "text-text", warning: "text-warning", danger: "text-danger", success: "text-success" } as const;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map((t) => {
        const body = (
          <>
            <span className="text-xs font-semibold text-text-2">{t.label}</span>
            <span className={cn("text-2xl leading-tight font-bold tabular-nums", text[t.tone])}>{t.value}</span>
            <span className="text-xs text-muted">{t.sub}</span>
          </>
        );
        const base = "flex flex-col items-start gap-1 rounded-card border bg-surface p-4 text-left shadow-card";
        if (!t.pick) return <div key={t.label} className={cn(base, "border-border")}>{body}</div>;
        const on = filter === t.key && t.key !== "all";
        return (
          <button key={t.label} type="button" aria-pressed={on} title={t.key === "all" ? undefined : "누르면 이 행만 보고, 다시 누르면 전체로 돌아갑니다"}
            onClick={() => onFilter(on || t.key === "all" ? "all" : t.key)}
            className={cn(base, "transition-colors duration-(--dur-fast) hover:border-accent focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]", on ? "border-accent bg-accent-soft" : "border-border")}>
            {body}
          </button>
        );
      })}
    </div>
  );
}
