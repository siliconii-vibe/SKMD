"use client";
import * as React from "react";
import { ChevronDown, ChevronsDown, ChevronsUp, ChevronUp } from "lucide-react";

export type MenuItem = { key: "toggle" | "expandAll" | "collapseAll"; label: string; run: () => void };
const ICON = { toggle: null, expandAll: ChevronsDown, collapseAll: ChevronsUp } as const;

/** 엑셀처럼 우클릭: 확장/축소, 전체 확장, 전체 축소 */
export function RowMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("click", onClose);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", onClose, true);
    return () => { document.removeEventListener("click", onClose); document.removeEventListener("keydown", key); window.removeEventListener("scroll", onClose, true); };
  }, [onClose]);
  const left = Math.max(8, Math.min(x, window.innerWidth - 168));
  const top = Math.max(8, Math.min(y, window.innerHeight - items.length * 36 - 16));
  return (
    <div role="menu" style={{ left, top }} className="fixed z-(--z-portal) min-w-36 rounded-control border border-border bg-surface p-1 shadow-pop">
      {items.map((it) => {
        const Icon = it.key === "toggle" ? (it.label === "확장" ? ChevronDown : ChevronUp) : ICON[it.key];
        return (
          <button key={it.key} type="button" role="menuitem" onClick={() => { onClose(); it.run(); }}
            className="flex w-full items-center gap-2 rounded-tile px-3 py-2 text-left text-sm text-text transition-colors duration-(--dur-fast) hover:bg-row-hover">
            {Icon && <Icon size={14} aria-hidden />}{it.label}
          </button>
        );
      })}
    </div>
  );
}
