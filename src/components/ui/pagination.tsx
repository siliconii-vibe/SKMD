"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// 5.17 페이지네이션 — 처음·끝·현재 ±1 만 보이고 사이는 …, 현재 쪽은 액센트 채움 + aria-current
export function Pagination({ page, pages, total, size, onPage, disabled }: { page: number; pages: number; total: number; size: number; onPage: (p: number) => void; disabled?: boolean }) {
  if (pages <= 1 && total <= size) return null;
  const nums = new Set<number>([1, pages]);
  for (let i = page - 1; i <= page + 1; i++) if (i >= 1 && i <= pages) nums.add(i);
  const list = [...nums].sort((a, b) => a - b);
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-control border px-2 text-xs font-semibold transition-colors duration-(--dur-fast) disabled:opacity-40 ";
  return (
    <nav aria-label="페이지" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
      <div className="text-sm text-muted"><b className="font-bold text-text tabular-nums">{from.toLocaleString()}–{to.toLocaleString()}</b> / <span className="tabular-nums">{total.toLocaleString()}</span></div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="이전 쪽" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)} className={btn + "border-border bg-surface hover:border-accent hover:bg-accent-soft hover:text-accent"}><ChevronLeft size={14} aria-hidden /></button>
        {list.map((p, i) => (
          <span key={p} className="contents">
            {i > 0 && p - (list[i - 1] ?? 0) > 1 && <span className="px-1 text-xs text-muted" aria-hidden>…</span>}
            <button type="button" disabled={disabled} aria-current={p === page ? "page" : undefined} onClick={() => p !== page && onPage(p)}
              className={cn(btn, "tabular-nums", p === page ? "border-accent bg-accent text-on-accent" : "border-border bg-surface hover:border-accent hover:bg-accent-soft hover:text-accent")}>{p}</button>
          </span>
        ))}
        <button type="button" aria-label="다음 쪽" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)} className={btn + "border-border bg-surface hover:border-accent hover:bg-accent-soft hover:text-accent"}><ChevronRight size={14} aria-hidden /></button>
      </div>
    </nav>
  );
}
