"use client";
import * as React from "react";
import { CircleAlert, PackageX, RotateCcw, TrendingDown, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { topic, type Facts } from "./margin-facts";
import type { FilterKey } from "./margin-stats";
import { pct } from "./margin-parts";

const SHOW = 4;
type Tone = "danger" | "warning";
type Props = {
  facts: Facts; showIdeal: boolean; loading: boolean;
  onOpen: (code: string) => void; onFilter: (f: Exclude<FilterKey, "all">) => void; onRetry: () => void; retryDisabled: boolean;
  className?: string;
};

const Code = ({ children, onOpen }: { children: string; onOpen?: (c: string) => void }) => onOpen
  ? <button type="button" onClick={() => onOpen(children)} title="누르면 상세를 엽니다" className="rounded-tile bg-surface-2 px-1 py-0.5 font-mono text-[0.92em] font-medium text-text hover:bg-border focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]">{children}</button>
  : <code className="rounded-tile bg-surface-2 px-1 py-0.5 font-mono text-[0.92em] font-medium text-text">{children}</code>;

function Group({ tone, icon, title, items, more, action }: { tone: Tone; icon: React.ReactNode; title: string; items: React.ReactNode[]; more: number; action: React.ReactNode }) {
  return (
    <section className="space-y-2 border-t border-border px-4 py-3 first:border-t-0">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
        <span aria-hidden className={cn("inline-flex size-6 items-center justify-center rounded-tile", tone === "danger" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>{icon}</span>{title}
      </h3>
      <ul className="space-y-1.5 text-sm leading-normal text-text-2">
        {items.map((it, i) => <li key={i}>{it}</li>)}
        {more > 0 && <li className="text-xs text-muted">외 {more.toLocaleString()}개</li>}
      </ul>
      <div>{action}</div>
    </section>
  );
}

/** 인사이트 패널: 이미 있는 사실만 문장으로 (적자 · 공급가 누락 · 불러오기 실패 · 적정재고 0) */
export function Insights({ facts: f, showIdeal, loading, onOpen, onFilter, onRetry, retryDisabled, className }: Props) {
  const cut = <T,>(a: T[]) => ({ list: a.slice(0, SHOW), more: Math.max(0, a.length - SHOW) });
  const groups: React.ReactNode[] = [];
  if (f.loss.length) {
    const c = cut(f.loss);
    groups.push(<Group key="loss" tone="danger" icon={<TrendingDown size={14} aria-hidden />} title={`적자 번들 ${f.loss.length.toLocaleString()}개`} more={c.more}
      items={c.list.map((x) => <><Code onOpen={onOpen}>{x.code}</Code>{topic(x.code)} 마진이 <b className="font-semibold text-danger tabular-nums">{pct(x.margin)}</b>로 적자예요.</>)}
      action={<Button size="sm" variant="secondary" onClick={() => onFilter("loss")}>적자만 보기</Button>} />);
  }
  if (f.missing.length) {
    const c = cut(f.missing);
    groups.push(<Group key="missing" tone="warning" icon={<TriangleAlert size={14} aria-hidden />} title={`공급가가 빠진 번들 ${f.missing.length.toLocaleString()}개`} more={c.more}
      items={c.list.map((x) => x.comps.length
        ? <><Code onOpen={onOpen}>{x.code}</Code>{topic(x.code)} 단가 없는 구성품이 있어 마진이 실제보다 높게 보일 수 있어요. <span className="font-mono text-xs text-muted">{x.comps.join(", ")}</span></>
        : <><Code onOpen={onOpen}>{x.code}</Code>{topic(x.code)} 공급가를 구하지 못했어요.</>)}
      action={<Button size="sm" variant="secondary" onClick={() => onFilter("missing")}>공급가 누락만 보기</Button>} />);
  }
  if (f.errors.length) {
    const c = cut(f.errors);
    groups.push(<Group key="error" tone="danger" icon={<CircleAlert size={14} aria-hidden />} title={`불러오지 못한 코드 ${f.errors.length.toLocaleString()}개`} more={c.more}
      items={c.list.map((x) => <><Code>{x.code}</Code>{topic(x.code)} 불러오지 못했어요. {x.message}</>)}
      action={<span className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => onFilter("error")}>실패만 보기</Button><Button size="sm" variant="secondary" disabled={retryDisabled} onClick={onRetry}><RotateCcw size={13} aria-hidden />입력칸에 담기</Button></span>} />);
  }
  if (showIdeal && f.noIdeal.length) {
    const c = cut(f.noIdeal);
    groups.push(<Group key="ideal" tone="warning" icon={<PackageX size={14} aria-hidden />} title={`적정재고가 0인 번들 ${f.noIdeal.length.toLocaleString()}개`} more={c.more}
      items={c.list.map((code) => <><Code onOpen={onOpen}>{code}</Code>{topic(code)} 적정재고가 0이에요.</>)}
      action={<Button size="sm" variant="secondary" onClick={() => onFilter("noIdeal")}>적정재고 0만 보기</Button>} />);
  }
  return (
    <aside aria-label="인사이트" className={cn("flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card", className)}>
      <div className="border-b border-border px-4 py-3"><h2 className="text-sm font-semibold text-text">인사이트</h2><p className="mt-0.5 text-xs text-muted">이미 계산된 값만 문장으로 정리해요.</p></div>
      <div className="min-h-0 flex-1 overflow-auto">
        {groups.length > 0 ? groups : (
          <p className="px-4 py-6 text-sm text-text-2">{loading ? "불러오는 대로 여기에 알려 드려요." : f.ok > 0 ? "적자·공급가 누락·불러오기 실패가 없어요." : "알려 드릴 내용이 아직 없어요."}</p>
        )}
      </div>
    </aside>
  );
}
