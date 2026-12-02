"use client";
import * as React from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

// 5.3 텍스트 입력 · 5.4 텍스트영역 · 5.5 셀렉트 · 5.6 체크박스 · 세그먼트
const box = "w-full rounded-control border border-border bg-surface text-base text-text placeholder:text-muted transition-[border-color,box-shadow] duration-(--dur-fast) hover:border-muted focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:shadow-[0_0_0_3px_var(--color-danger-soft)]";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { sm?: boolean; onClear?: () => void }>(function Input({ className, sm, onClear, value, ...rest }, ref) {
  const has = onClear && value !== undefined && String(value).length > 0;
  return (
    <span className="relative inline-flex w-full">
      <input ref={ref} value={value} className={cn(box, sm ? "h-8 px-3 text-sm" : "h-10 px-3", has && "pr-8", className)} {...rest} />
      {has && (
        <button type="button" aria-label="지우기" onClick={onClear} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-tile p-0.5 text-muted hover:text-text">
          <X size={14} aria-hidden />
        </button>
      )}
    </span>
  );
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(box, "min-h-[76px] resize-y px-3 py-2.5 leading-[1.5]", className)} {...rest} />;
});

/** 5.5 셀렉트(고르기만): 기본 select 에 토큰을 입힌다 */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { sm?: boolean }>(function Select({ className, sm, children, ...rest }, ref) {
  return (
    <span className="relative inline-flex">
      <select ref={ref} className={cn(box, "appearance-none font-medium", sm ? "h-8 pr-8 pl-3 text-sm" : "h-10 pr-9 pl-3", className)} {...rest}>
        {children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 opacity-50" aria-hidden />
    </span>
  );
});

/** 체크박스: 원형 18px, 선택 시 액센트 채움 + 굵은 체크 */
export const Checkbox = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { label?: React.ReactNode }>(function Checkbox({ className, label, checked, ...rest }, ref) {
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-sm text-text", rest.disabled && "cursor-not-allowed opacity-50", className)}>
      <span className="relative inline-flex size-[18px] shrink-0">
        <input ref={ref} type="checkbox" checked={checked} className="peer absolute inset-0 m-0 size-full cursor-[inherit] appearance-none rounded-pill border-[1.5px] border-muted bg-transparent transition-[background-color,border-color,box-shadow] duration-(--dur-fast) hover:border-accent checked:border-accent checked:bg-accent focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)] focus-visible:outline-none" {...rest} />
        <Check size={12} strokeWidth={3} className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-on-accent opacity-0 peer-checked:opacity-100" aria-hidden />
      </span>
      {label}
    </label>
  );
});

/** 세그먼트(하나 고르기). 고른 칸 = 액센트 채움 + 700 + 앞의 체크 (채움 외 신호 둘) */
export function Segmented<T extends string>({ value, onChange, options, label, sm, disabled }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; title?: string }[]; label: string; sm?: boolean; disabled?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex overflow-hidden rounded-control border border-border bg-surface", sm ? "h-8" : "h-10")}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" aria-pressed={on} disabled={disabled} title={o.title} onClick={() => onChange(o.value)}
            className={cn("inline-flex min-w-12 items-center justify-center gap-1 px-4 text-sm transition-colors duration-(--dur-fast)", i > 0 && "border-l border-border", on ? "bg-accent font-bold text-on-accent" : "font-medium text-text-2 hover:bg-row-hover")}>
            {on && <Check size={13} strokeWidth={3} aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 토글(독립 선택): 세그먼트와 같은 모양, 여러 개를 동시에 켤 수 있다 (aria-pressed) */
export function ToggleGroup({ items, label, sm }: { items: { key: string; label: string; on: boolean; toggle: () => void }[]; label: string; sm?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex overflow-hidden rounded-control border border-border bg-surface", sm ? "h-8" : "h-10")}>
      {items.map((o, i) => (
        <button key={o.key} type="button" aria-pressed={o.on} onClick={o.toggle}
          className={cn("inline-flex min-w-12 items-center justify-center gap-1 px-4 text-sm transition-colors duration-(--dur-fast)", i > 0 && "border-l border-border", o.on ? "bg-accent font-bold text-on-accent" : "font-medium text-text-2 hover:bg-row-hover")}>
          {o.on && <Check size={13} strokeWidth={3} aria-hidden />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** 스위치: 옆에 상태 낱말을 항상 그린다 */
export function Switch({ checked, onChange, label, onText = "켜짐", offText = "꺼짐" }: { checked: boolean; onChange: (v: boolean) => void; label: string; onText?: string; offText?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cn("relative h-5 w-9 rounded-pill border transition-colors duration-(--dur-fast) ease-out focus-visible:shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-accent)] focus-visible:outline-none", checked ? "border-accent bg-accent" : "border-border-strong bg-surface-2")}>
        <span className={cn("absolute top-1/2 size-4 -translate-y-1/2 rounded-pill transition-[left,background-color] duration-(--dur-fast) ease-out", checked ? "left-[calc(100%-18px)] bg-on-accent" : "left-px bg-text-2")} />
      </button>
      <span className="text-text-2">{checked ? onText : offText}</span>
    </span>
  );
}
