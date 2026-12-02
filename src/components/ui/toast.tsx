"use client";
import * as React from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

// 5.13 토스트 — 우상단·상단바 바로 아래, 아래로 쌓이고 새 것이 맨 위. 모든 성공·실패는 토스트로 말한다.
type ToastKind = "success" | "error" | "info";
type Action = { label: string; href?: string; onClick?: () => void };
type Item = { id: number; kind: ToastKind; message: string; title?: string | undefined; ms: number; action?: Action | undefined };
type Ctx = { toast: (message: string, kind?: ToastKind, o?: { title?: string; ms?: number; action?: Action }) => void };

const ToastCtx = React.createContext<Ctx>({ toast: () => undefined });
export const useToast = (): Ctx => React.useContext(ToastCtx);

const ICON = { success: CheckCircle2, error: CircleAlert, info: Info } as const;
const BAND = { success: "before:bg-success", error: "before:bg-danger", info: "before:bg-info" } as const;
const TONE = { success: "text-success", error: "text-danger", info: "text-info" } as const;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<Item[]>([]);
  const seq = React.useRef(0);
  const remove = React.useCallback((id: number) => setItems((l) => l.filter((x) => x.id !== id)), []);
  const toast = React.useCallback<Ctx["toast"]>((message, kind = "success", o) => {
    const id = ++seq.current;
    const ms = o?.ms ?? (o?.action ? 7000 : kind === "success" ? 3800 : 7000);
    setItems((l) => [{ id, kind, message, title: o?.title, ms, action: o?.action }, ...l].slice(0, 8)); // 새 것이 맨 위
  }, []);
  const value = React.useMemo(() => ({ toast }), [toast]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div
        role="region"
        aria-live="polite"
        aria-label="알림"
        className="pointer-events-none fixed top-[calc(var(--topbar-h)+var(--space-4))] right-6 z-(--z-toast) flex w-[min(380px,calc(100vw-2*var(--space-4)))] flex-col gap-2 max-md:right-3 max-md:left-3 max-md:w-auto"
      >
        {items.map((t) => <ToastCard key={t.id} item={t} onClose={() => remove(t.id)} />)}
      </div>
    </ToastCtx.Provider>
  );
}

function ToastCard({ item, onClose }: { item: Item; onClose: () => void }) {
  const [hover, setHover] = React.useState(false);
  React.useEffect(() => {
    if (hover) return;
    const t = setTimeout(onClose, item.ms);
    return () => clearTimeout(t);
  }, [hover, item.ms, onClose]);
  const Icon = ICON[item.kind];
  return (
    <div
      role="status"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={cn(
        "toast-in pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-control border border-border bg-surface p-3 pl-4 shadow-pop",
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:content-['']",
        BAND[item.kind],
      )}
    >
      <Icon size={17} className={cn("mt-px", TONE[item.kind])} aria-hidden />
      <div className="min-w-0 flex-1 text-sm leading-[1.45]">
        {item.title && <div className="font-bold text-text">{item.title}</div>}
        <div className="text-text-2">{item.message}</div>
        {item.action && (item.action.href
          ? <a href={item.action.href} onClick={onClose} className="mt-1 inline-block text-xs font-semibold text-accent underline underline-offset-2">{item.action.label}</a>
          : <button type="button" onClick={() => { item.action?.onClick?.(); onClose(); }} className="mt-1 block text-xs font-semibold text-accent underline underline-offset-2">{item.action.label}</button>)}
      </div>
      <button type="button" aria-label="알림 닫기" onClick={onClose} className="-m-1 rounded-tile p-1 text-muted hover:bg-row-hover hover:text-text">
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
