import * as React from "react";
import { CircleAlert, PackageX, RotateCcw, TrendingDown, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Facts } from "./answer-facts";
import type { FilterKey } from "./margin-stats";
import { pct } from "./margin-parts";

type Item = { code: string; note: string; tone?: "danger" };
type Card = { key: string; tone: "danger" | "warning"; icon: React.ReactNode; title: string; items: Item[]; more: number; action: { label: string; run: () => void } };
const SHOW = 3;

type Props = {
  facts: Facts; showIdeal: boolean;
  onOpen: (code: string) => void; onFilter: (f: Exclude<FilterKey, "all">) => void; onRetry: () => void; retryDisabled: boolean;
};

/** 인사이트 카드: 사실만 (적자 · 공급가 누락 · 적정재고 0 · 불러오기 실패). 각 카드에 후속 동작 버튼 */
export function Insights({ facts: f, showIdeal, onOpen, onFilter, onRetry, retryDisabled }: Props) {
  const cards: Card[] = [];
  const cut = <T,>(a: T[]) => ({ list: a.slice(0, SHOW), more: Math.max(0, a.length - SHOW) });
  if (f.loss.length) {
    const c = cut(f.loss);
    cards.push({ key: "loss", tone: "danger", icon: <TrendingDown size={15} aria-hidden />, title: `적자 번들 ${f.loss.length.toLocaleString()}개`, more: c.more,
      items: c.list.map((x) => ({ code: x.code, note: `마진 ${pct(x.margin)}`, tone: "danger" as const })), action: { label: "적자만 보기", run: () => onFilter("loss") } });
  }
  if (f.missing.length) {
    const c = cut(f.missing);
    cards.push({ key: "missing", tone: "warning", icon: <TriangleAlert size={15} aria-hidden />, title: `공급가가 빠진 번들 ${f.missing.length.toLocaleString()}개`, more: c.more,
      items: c.list.map((x) => ({ code: x.code, note: x.comps.length ? `단가 없는 구성품 ${x.comps.join(", ")}` : "공급가를 구하지 못했어요" })), action: { label: "단가 없는 구성품 보기", run: () => onFilter("missing") } });
  }
  if (showIdeal && f.noIdeal.length) {
    const c = cut(f.noIdeal);
    cards.push({ key: "ideal", tone: "warning", icon: <PackageX size={15} aria-hidden />, title: `적정재고가 0인 번들 ${f.noIdeal.length.toLocaleString()}개`, more: c.more,
      items: c.list.map((code) => ({ code, note: "적정재고 0" })), action: { label: "적정재고 0만 보기", run: () => onFilter("noIdeal") } });
  }
  if (f.errors.length) {
    const c = cut(f.errors);
    cards.push({ key: "error", tone: "danger", icon: <CircleAlert size={15} aria-hidden />, title: `불러오지 못한 코드 ${f.errors.length.toLocaleString()}개`, more: c.more,
      items: c.list.map((x) => ({ code: x.code, note: x.message })), action: { label: "실패한 코드 다시 시도", run: onRetry } });
  }
  if (!cards.length) return null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {cards.map((c, i) => (
        <article key={c.key} className="rise-in flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card" style={{ animationDelay: `calc(var(--dur-stagger) * ${i * 2})` }}>
          <h3 className="flex items-center gap-2 text-sm font-bold text-text">
            <span className={cn("inline-flex size-6 items-center justify-center rounded-tile", c.tone === "danger" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>{c.icon}</span>{c.title}
          </h3>
          <ul className="min-w-0 flex-1 space-y-1.5">
            {c.items.map((x) => (
              <li key={x.code} className="flex min-w-0 flex-col gap-0.5">
                {c.key === "error"
                  ? <span className="font-mono text-xs font-semibold text-text">{x.code}</span>
                  : <button type="button" onClick={() => onOpen(x.code)} title="누르면 상세를 엽니다" className="w-fit max-w-full truncate rounded-tile text-left font-mono text-xs font-semibold text-text underline decoration-border-strong underline-offset-2 hover:decoration-accent focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)]">{x.code}</button>}
                <span className={cn("text-xs leading-normal", x.tone === "danger" ? "font-semibold text-danger" : "text-text-2")}>{x.note}</span>
              </li>
            ))}
            {c.more > 0 && <li className="text-xs text-muted">외 {c.more.toLocaleString()}개</li>}
          </ul>
          <div>
            <Button size="sm" variant="secondary" disabled={c.key === "error" && retryDisabled} onClick={c.action.run}>
              {c.key === "error" && <RotateCcw size={13} aria-hidden />}{c.action.label}
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}
