"use client";
import * as React from "react";
import { Info } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import { cn } from "@/lib/utils";

// 5.11 배지 — 글자색 + soft 배경 + 6px 점. 색만으로 말하지 않는다(낱말이 항상 같이 있다).
export type Tone = "success" | "info" | "warning" | "danger" | "neutral";
const TONE: Record<Tone, string> = {
  success: "bg-success-soft text-success", info: "bg-info-soft text-info", warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger", neutral: "bg-neutral-soft text-neutral",
};
export function Badge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs leading-[1.7] font-semibold whitespace-nowrap", TONE[tone], className)}>
      <span aria-hidden className="size-1.5 rounded-pill bg-current" />
      {children}
    </span>
  );
}

// 5.8 카드
export function Card({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("overflow-hidden rounded-card border border-border bg-surface shadow-card", className)} {...rest} />;
}
export function CardHead({ title, children, className }: { title: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3 border-b border-border px-4 py-3", className)}>
      <h2 className="text-base font-semibold text-text">{title}</h2>
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}

// 5.19 스켈레톤 — 조각은 aria-hidden, 감싼 상자에 role=status · aria-busy + 보이지 않는 한 줄
export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div aria-hidden className={cn("skel h-3", className)} style={style} />;
}
export function SkeletonBlock({ rows = 5, label, className }: { rows?: number; label: string; className?: string }) {
  const widths = ["72%", "58%", "84%", "64%", "78%"];
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn("space-y-3 p-4", className)}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-3" style={{ width: widths[i % widths.length] ?? "70%" }} />)}
    </div>
  );
}

// 5.18 빈 상태
export function EmptyState({ title, desc, tone = "slate", action, small, role }: { title: string; desc?: string; tone?: "blue" | "slate" | "rose" | "amber"; action?: React.ReactNode; small?: boolean; role?: "status" | "alert" }) {
  const T = { blue: "text-icon-blue", slate: "text-icon-slate", rose: "text-icon-rose", amber: "text-icon-amber" }[tone];
  return (
    <div role={role ?? "status"} aria-label={title} className={cn("flex flex-col items-center justify-center gap-4 text-center", small ? "px-4 py-6" : "min-h-[320px] px-6 py-12")}>
      <div aria-hidden className={cn("flex items-center justify-center rounded-pill border border-dashed border-border-strong bg-surface-2", small ? "size-12" : "size-20")}>
        <Info size={small ? 18 : 24} className={T} />
      </div>
      <div className="space-y-1">
        <div className={cn("font-bold text-text", small ? "text-base" : "text-lg")}>{title}</div>
        {desc && <p className={cn("mx-auto max-w-[440px] leading-[1.5] text-muted", small ? "text-sm" : "text-base")}>{desc}</p>}
      </div>
      {action}
    </div>
  );
}

// 5.12 설명 힌트(정보 아이콘 버튼 + 팝오버) — 사용법만 담는다
export function InfoHint({ children, label = "설명 보기" }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = (v: boolean) => { if (timer.current) clearTimeout(timer.current); if (v) setOpen(true); else timer.current = setTimeout(() => setOpen(false), 120); };
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" aria-label={label} title={label} onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)}
          className={cn("inline-flex size-[26px] cursor-help items-center justify-center rounded-control text-muted transition-colors duration-(--dur-fast) hover:bg-row-hover hover:text-text", open && "bg-row-hover text-text")}>
          <Info size={16} aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="bottom" align="start" sideOffset={6} onPointerEnter={() => hold(true)} onPointerLeave={() => hold(false)} onOpenAutoFocus={(e) => e.preventDefault()}
          className="pop-in z-(--z-portal) w-[min(460px,100vw-48px)] rounded-card border border-border bg-surface p-3 text-sm leading-[1.55] text-text-2 shadow-pop [&_b]:font-bold [&_b]:text-text">
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// 5.12 툴팁 (지연 0)
export function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={0}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content side="bottom" sideOffset={6} className="pop-in z-(--z-portal) rounded-control border border-border bg-surface px-3 py-1.5 text-xs whitespace-nowrap text-text shadow-pop">
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

/** 숫자·건수 등 고정폭 숫자 */
export function Num({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{children}</span>;
}
