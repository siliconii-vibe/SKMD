"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// 5.14 모달·확인창 — 포커스 가둠(Radix), Esc·바깥 누름·X 로 닫힘. 모달 제목은 h2.
type Size = "md" | "lg" | "xl";
const W: Record<Size, string> = { md: "sm:w-[560px]", lg: "sm:w-[860px]", xl: "sm:w-[1080px]" };

export function Modal({ open, onOpenChange, title, subtitle, size = "md", footer, children, locked, onOpenAutoFocus }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; subtitle?: string | undefined; size?: Size; footer?: React.ReactNode; children: React.ReactNode; locked?: boolean; onOpenAutoFocus?: (e: Event) => void;
}) {
  return (
    <D.Root open={open} onOpenChange={(o) => { if (!o && locked) return; onOpenChange(o); }}>
      <D.Portal>
        <D.Overlay className="pop-in fixed inset-0 z-(--z-modal-overlay) bg-overlay" />
        <D.Content
          onOpenAutoFocus={onOpenAutoFocus}
          aria-describedby={undefined}
          className={cn("pop-in fixed top-1/2 left-1/2 z-(--z-modal) flex max-h-[calc(100dvh-2*var(--space-8))] w-[calc(100%-2*var(--space-4))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-card border border-border bg-surface shadow-pop max-md:h-dvh max-md:max-h-none max-md:w-full max-md:rounded-none max-md:border-0", W[size])}
        >
          <div className="flex items-start gap-3 border-b border-border p-4">
            <div className="min-w-0 flex-1">
              <D.Title className="truncate text-lg leading-tight font-bold text-text">{title}</D.Title>
              {subtitle && <div className="mt-[3px] text-xs text-muted">{subtitle}</div>}
            </div>
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="닫기" disabled={locked}><X size={16} aria-hidden /></Button>
            </D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** 확인창: 되돌리기 어려운 동작 직전에만. 버튼 순서 [취소][확인], 확인 버튼에 loading, 진행 중에는 취소도 잠근다. */
export function ConfirmDialog({ open, onOpenChange, title, confirmLabel, onConfirm, busy, danger, children }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; confirmLabel: string; onConfirm: () => void; busy?: boolean; danger?: boolean; children: React.ReactNode;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} locked={!!busy}
      footer={<>
        <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={!!busy}>취소</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={!!busy}>{confirmLabel}</Button>
      </>}>
      <div className="space-y-3 p-4 text-sm leading-[1.55] text-text-2">{children}</div>
    </Modal>
  );
}
