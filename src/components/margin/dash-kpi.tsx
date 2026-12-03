"use client";
import * as React from "react";
import { CircleAlert, Layers, PackageX, Percent, TrendingDown, TriangleAlert } from "lucide-react";
import { InfoHint, Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { Facts } from "./margin-facts";
import type { FilterKey } from "./margin-stats";
import { pct } from "./margin-parts";

type Tone = "neutral" | "danger" | "warning";
type CardProps = {
  label: string; value: React.ReactNode; unit?: string; sub?: React.ReactNode; icon: React.ReactNode; tone: Tone;
  /** 누르면 아래 표가 이 조건으로 걸러진다 */
  onPress?: (() => void) | undefined; active?: boolean; hint?: React.ReactNode; loading?: boolean;
};
const ICON: Record<Tone, string> = { neutral: "bg-surface-2 text-text-2", danger: "bg-danger-soft text-danger", warning: "bg-warning-soft text-warning" };
const NUM: Record<Tone, string> = { neutral: "text-text", danger: "text-danger", warning: "text-warning" };

function Card({ label, value, unit, sub, icon, tone, onPress, active, hint, loading }: CardProps) {
  const inner = (
    <>
      <span className="flex items-center gap-2 text-xs font-semibold text-text-2">
        <span aria-hidden className={cn("inline-flex size-6 items-center justify-center rounded-tile", ICON[tone])}>{icon}</span>
        {label}
      </span>
      <span className="flex items-baseline gap-1">
        {loading ? <Skeleton className="h-8 w-16" /> : <span className={cn("text-2xl leading-none font-bold tabular-nums", NUM[tone])}>{value}</span>}
        {!loading && unit && <span className="text-sm font-medium text-muted">{unit}</span>}
      </span>
      <span className="min-h-4 text-xs text-muted">{loading ? <Skeleton className="w-24" /> : sub}</span>
    </>
  );
  const box = cn("rise-in relative flex min-w-0 flex-col gap-2 rounded-card border bg-surface p-4 text-left shadow-card transition-[border-color,background-color] duration-(--dur-fast)", active ? "border-accent bg-surface-2" : "border-border");
  return (
    <div className="relative min-w-0">
      {onPress
        ? <button type="button" aria-pressed={active ?? false} onClick={onPress} className={cn(box, "w-full cursor-pointer hover:border-border-strong hover:bg-row-hover focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]", active && "hover:border-accent")}>{inner}</button>
        : <div className={cn(box, "h-full")}>{inner}</div>}
      {hint && <span className="absolute top-3 right-3">{hint}</span>}
    </div>
  );
}

type Props = {
  facts: Facts; loading: boolean; showIdeal: boolean;
  filter: FilterKey; onFilter: (f: FilterKey) => void;
};

/** KPI 카드 줄: 숫자는 크게. 카드를 누르면 표가 그 조건으로 걸러진다(다시 누르면 전체) */
export function KpiRow({ facts: f, loading, showIdeal, filter, onFilter }: Props) {
  const wait = loading && f.ok === 0 && f.errors.length === 0;
  const toggle = (k: Exclude<FilterKey, "all">) => () => onFilter(filter === k ? "all" : k);
  const cards: React.ReactNode[] = [
    <Card key="all" label="불러온 번들" icon={<Layers size={14} />} tone="neutral" loading={wait} active={filter === "all"} onPress={() => onFilter("all")}
      value={f.ok.toLocaleString()} unit={`/ ${f.total.toLocaleString()}개`}
      sub={loading ? `불러오는 중 (${(f.ok + f.errors.length).toLocaleString()} / ${f.total.toLocaleString()})` : f.errors.length ? <span className="font-semibold text-danger">실패 {f.errors.length.toLocaleString()}건</span> : "모두 불러왔어요"} />,
    <Card key="avg" label="평균 마진" icon={<Percent size={14} />} tone={f.avg != null && f.avg < 0 ? "danger" : "neutral"} loading={wait}
      value={f.avg == null ? "-" : pct(f.avg)} sub={f.avg == null ? "계산된 마진이 없어요" : `${f.avgN.toLocaleString()}개 번들의 평균 (공급가 누락 제외)`}
      hint={<InfoHint label="평균 마진 설명"><div className="space-y-1"><div><b>쿠폰적용가 대비 마진</b>의 평균입니다.</div><div>번들마다 이미 계산된 마진(%)을 더해 개수로 나눈 단순 평균이라, 판매량·매출로 가중하지 않습니다. 마진을 아직 계산하지 못한 번들과, 단가 없는 구성품이 있어 마진이 실제보다 높게 나오는 공급가 누락 번들은 뺍니다.</div></div></InfoHint>} />,
    <Card key="loss" label="적자 번들" icon={<TrendingDown size={14} />} tone={f.loss.length ? "danger" : "neutral"} loading={wait} active={filter === "loss"} onPress={toggle("loss")}
      value={f.loss.length.toLocaleString()} unit="개" sub={f.loss.length ? "마진이 0보다 작은 번들" : "적자 번들이 없어요"} />,
    <Card key="missing" label="공급가 누락" icon={<TriangleAlert size={14} />} tone={f.missing.length ? "warning" : "neutral"} loading={wait} active={filter === "missing"} onPress={toggle("missing")}
      value={f.missing.length.toLocaleString()} unit="개" sub={f.missing.length ? "단가 없는 구성품이 있어요" : "빠진 번들이 없어요"} />,
  ];
  if (showIdeal) {
    cards.push(<Card key="ideal" label="적정재고 0" icon={<PackageX size={14} />} tone={f.noIdeal.length ? "warning" : "neutral"} loading={wait} active={filter === "noIdeal"} onPress={toggle("noIdeal")}
      value={f.noIdeal.length.toLocaleString()} unit="개" sub={f.noIdeal.length ? "적정재고가 0인 번들" : "해당하는 번들이 없어요"} />);
  }
  if (f.errors.length) {
    cards.push(<Card key="err" label="불러오기 실패" icon={<CircleAlert size={14} />} tone="danger" active={filter === "error"} onPress={toggle("error")}
      value={f.errors.length.toLocaleString()} unit="개" sub="누르면 실패한 코드만 봐요" />);
  }
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:[grid-template-columns:repeat(var(--kpi-n),minmax(0,1fr))]" style={{ "--kpi-n": cards.length } as React.CSSProperties}>{cards}</div>;
}
