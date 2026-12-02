"use client";
import * as React from "react";
import { Check } from "lucide-react";
import { getBrands } from "@/lib/api";
import { Input } from "@/components/ui/inputs";
import { cn } from "@/lib/utils";

/** 브랜드 콤보박스: 입력 300ms 뒤 조회, 방향키·Enter·Esc. 목록에서 골라야 조회할 수 있다(선택 상태는 onSelect 로 알린다). */
export function BrandCombo({ selected, onSelect }: { selected: string | null; onSelect: (nm: string | null) => void }) {
  const [text, setText] = React.useState("");
  const [items, setItems] = React.useState<string[]>([]);
  const [failed, setFailed] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = React.useRef("");
  const listId = React.useId();
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const close = () => { setOpen(false); setActive(-1); };
  const pick = (nm: string) => { setText(nm); onSelect(nm); close(); };
  const onInput = (v: string) => {
    setText(v); onSelect(null);
    if (timer.current) clearTimeout(timer.current);
    const q = v.trim();
    latest.current = q;
    if (!q) { close(); return; }
    timer.current = setTimeout(() => {
      void getBrands(q).then((r) => {
        if (latest.current !== q) return;
        setItems(r.rows.map((x) => x.nm)); setFailed(false); setActive(-1); setOpen(true);
      }).catch(() => {
        if (latest.current !== q) return;
        setItems([]); setFailed(true); setActive(-1); setOpen(true);
      });
    }, 300);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { const nm = items[active]; if (nm !== undefined) { e.preventDefault(); pick(nm); } }
    else if (e.key === "Escape") close();
  };

  return (
    <div className="flex items-center gap-2">
      <div className="relative w-64">
        <Input value={text} onChange={(e) => onInput(e.target.value)} onKeyDown={onKey} onBlur={close}
          onClear={() => { setText(""); onSelect(null); close(); }}
          placeholder="브랜드명 입력 (스타일코리안 기준, 예: HYAAH)" autoComplete="off"
          role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-label="브랜드"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} />
        {open && (
          <ul id={listId} role="listbox" className="absolute top-full left-0 z-(--z-dropdown) mt-1 max-h-64 w-full overflow-auto rounded-control border border-border bg-surface p-1 shadow-pop">
            {items.length === 0 && <li className="px-2.5 py-2 text-sm text-muted">{failed ? "브랜드 목록을 불러오지 못했습니다." : "검색 결과가 없습니다."}</li>}
            {items.map((nm, i) => (
              <li key={nm} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); pick(nm); }}
                className={cn("cursor-pointer rounded-tile px-2.5 py-2 text-sm", i === active ? "bg-row-hover font-semibold text-nav-active-text shadow-[inset_0_0_0_2px_var(--color-focus-ring)]" : "hover:bg-row-hover")}>
                {nm}
              </li>
            ))}
          </ul>
        )}
      </div>
      {selected && <span className="inline-flex items-center gap-1 text-xs font-semibold text-success"><Check size={13} strokeWidth={3} aria-hidden />선택됨</span>}
    </div>
  );
}
