import * as React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Seg } from "./answer-facts";

/** 사용자의 질문: 오른쪽 말풍선 */
export function Question({ id, children }: { id: number; children: React.ReactNode }) {
  return (
    <div id={`q-${id}`} className="rise-in flex scroll-mt-[calc(var(--topbar-h)+var(--pagebar-h)+var(--space-4))] justify-end">
      <p className="max-w-[85%] rounded-card rounded-br-tile bg-surface-2 px-4 py-2.5 text-base leading-normal break-words whitespace-pre-wrap text-text">{children}</p>
    </div>
  );
}

/** AI 마크 */
export function Mark({ className, busy, size = 14 }: { className?: string; busy?: boolean | undefined; size?: number }) {
  return (
    <span aria-hidden className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-pill bg-action text-on-action", busy && "mark-pulse", className)}>
      <Sparkles size={size} />
    </span>
  );
}

/** 답변: 왼쪽 마크 + 오른쪽 내용 */
export function Answer({ children, busy, label }: { children: React.ReactNode; busy?: boolean; label: string }) {
  return (
    <section aria-label={label} className="rise-in flex gap-3">
      <Mark busy={busy} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-4">{children}</div>
    </section>
  );
}

/** 요약 문장의 숫자·코드 강조 */
export function SegText({ segs }: { segs: Seg[] }) {
  return (
    <>
      {segs.map((s, i) => typeof s === "string" ? <React.Fragment key={i}>{s}</React.Fragment>
        : "n" in s ? <b key={i} className="font-bold text-text tabular-nums">{s.n}</b>
        : <code key={i} className="rounded-tile bg-surface-2 px-1 py-0.5 font-mono text-[0.92em] font-medium text-text">{s.code}</code>)}
    </>
  );
}

/** 제안 · 후속 칩 */
export function Suggest({ icon, children, onClick, big, disabled, title }: { icon?: React.ReactNode; children: React.ReactNode; onClick: () => void; big?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title}
      className={cn("inline-flex items-center gap-2 rounded-pill border border-border bg-surface text-text-2 shadow-card transition-[background-color,border-color,color,transform] duration-(--dur-fast) hover:border-border-strong hover:bg-row-hover hover:text-text focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
        big ? "px-4 py-2.5 text-base" : "px-3 py-1.5 text-xs font-medium")}>
      {icon && <span aria-hidden className="text-muted">{icon}</span>}{children}
    </button>
  );
}
