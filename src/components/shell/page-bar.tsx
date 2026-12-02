"use client";
import * as React from "react";
import { BackButton } from "@/components/shell/back-button";
import { InfoHint } from "@/components/ui/misc";

// 5.22 페이지 바 — 모든 화면 최상단 한 줄: 뒤로가기 · 제목(h1) · 설명(정보 아이콘 팝오버) · 동적 사실 · 액션
export function PageBar({ title, back, description, facts, actions }: { title: string; back: { href: string; label: string }; description?: React.ReactNode; facts?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-(--z-sticky) flex min-h-(--pagebar-h) flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-bg px-6 py-2 max-md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <BackButton href={back.href} label={back.label} />
        <span aria-hidden className="h-4 w-px bg-border-strong" />
        <h1 className="truncate text-lg leading-tight font-bold text-text max-md:text-md" title={title}>{title}</h1>
        {description && <InfoHint>{description}</InfoHint>}
      </div>
      {facts && <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted">{facts}</div>}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={"px-6 pt-4 pb-6 max-md:p-4 " + (className ?? "")}>{children}</div>;
}
