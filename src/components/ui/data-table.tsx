"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/inputs";

// 5.9 표 — 머리는 배경 없이 아래 2px 강한 보더, 셀 nowrap, 행 hover, 머리 고정. 숫자는 왼쪽 정렬 + 고정폭 숫자.
// 열 너비는 머리 오른쪽 끝을 끌어서 바꾸고(더블클릭 = 초기화) 열 순서는 머리글을 끌어서(키보드: Alt + ← →) 바꾼다. 둘 다 브라우저에 저장한다. 실행 열은 맨 앞에 고정.
/** narrow = 좁은 열(스위치·짧은 숫자): 안쪽 여백을 줄이고 가운데 정렬 */
export type Col<R> = { key: string; label: string; num?: boolean; narrow?: boolean; render?: (r: R) => React.ReactNode };

function readWidths(key: string, n: number, def?: number[]): number[] {
  try {
    const w: unknown = JSON.parse(localStorage.getItem("colw:" + key) ?? "null");
    if (Array.isArray(w) && w.length === n && w.every((v) => typeof v === "number" && v > 0) && Math.abs((w as number[]).reduce((a, v) => a + v, 0) - 100) <= 1) return w as number[];
  } catch { /* 저장값 없음 */ }
  return def && def.length === n ? def : Array<number>(n).fill(100 / n);
}

/** 저장된 열 순서(없는 열은 뒤에 붙인다). 표와 엑셀 내려받기가 같은 순서를 쓴다. */
export function savedColOrder(storageKey: string, keys: string[]): string[] {
  try {
    const o: unknown = JSON.parse(localStorage.getItem("cols:" + storageKey) ?? "null");
    if (Array.isArray(o)) {
      const have = new Set(keys);
      const out = (o as unknown[]).filter((k): k is string => typeof k === "string" && have.has(k));
      keys.forEach((k) => { if (!out.includes(k)) out.push(k); });
      return out;
    }
  } catch { /* 저장값 없음 */ }
  return keys;
}

/** 맨 앞 체크박스 열: 고른 행은 화면 바깥(부모)이 들고 있고, 머리의 체크박스는 현재 쪽 전체 선택·해제 */
export type RowSelect<R> = { checked: (r: R) => boolean; onToggle: (r: R, on: boolean) => void; onToggleAll: (rows: R[], on: boolean) => void; disabled?: boolean };

export function DataTable<R>({ cols, rows, rowKey, onRow, action, actionLabel = "실행", storageKey, minWidth, rowHref, select, defaultWidths }: {
  cols: Col<R>[]; rows: R[]; rowKey: (r: R) => string; onRow?: (r: R) => void; action?: (r: R) => React.ReactNode; actionLabel?: string; storageKey: string; minWidth?: number; rowHref?: (r: R) => string; select?: RowSelect<R>;
  /** 열 너비 기본값(%, 합 100, 맨 앞 체크박스·실행 열 포함한 열 수와 같아야 한다). 없으면 같은 폭 */
  defaultWidths?: number[];
}) {
  const keySig = cols.map((c) => c.key).join("|");
  const [order, setOrder] = React.useState<string[]>(() => cols.map((c) => c.key));
  const byKey = new Map(cols.map((c) => [c.key, c] as const));
  const shown = order.map((k) => byKey.get(k)).filter((c): c is Col<R> => !!c);
  const off = (select ? 1 : 0) + (action ? 1 : 0);
  const heads = (select ? [""] : []).concat(action ? [actionLabel] : []).concat(shown.map((c) => c.label));
  const allOn = !!select && rows.length > 0 && rows.every((r) => select.checked(r));
  const n = heads.length;
  const evenW = () => (defaultWidths && defaultWidths.length === n ? defaultWidths : Array<number>(n).fill(100 / n));
  const [w, setW] = React.useState<number[]>(evenW);
  const [over, setOver] = React.useState<{ key: string; after: boolean } | null>(null);
  const [onHandle, setOnHandle] = React.useState<number | null>(null); // 너비 조절 손잡이 위에서는 열 끌기를 켜지 않는다
  const tableRef = React.useRef<HTMLTableElement>(null);
  const dragKey = React.useRef<string | null>(null);
  const focusKey = React.useRef<string | null>(null);
  React.useEffect(() => { const t = setTimeout(() => setW(readWidths(storageKey, n, defaultWidths)), 0); return () => clearTimeout(t); }, [storageKey, n, defaultWidths]);
  React.useEffect(() => { const t = setTimeout(() => setOrder(savedColOrder(storageKey, keySig.split("|"))), 0); return () => clearTimeout(t); }, [storageKey, keySig]);
  React.useEffect(() => { // 키보드로 옮긴 뒤 같은 머리글에 포커스를 되돌린다
    const k = focusKey.current;
    if (k) { focusKey.current = null; tableRef.current?.querySelector<HTMLElement>(`th[data-col="${CSS.escape(k)}"]`)?.focus(); }
  }, [order]);

  const move = (id: string, to: string, after: boolean) => {
    const o = order.filter((k) => k !== id);
    let at = o.indexOf(to) + (after ? 1 : 0);
    if (at < 0) at = o.length;
    o.splice(at, 0, id);
    setOrder(o);
    try { localStorage.setItem("cols:" + storageKey, JSON.stringify(o)); } catch { /* 저장 불가 */ }
  };

  const startDrag = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX, tot = tableRef.current?.offsetWidth ?? 1, a = w[i] ?? 0, b = w[i + 1] ?? 0;
    const min = Math.min(40 / tot * 100, (a + b) / 2);
    const onMove = (m: PointerEvent) => {
      const d = Math.max(min - a, Math.min(b - min, (m.clientX - x0) / tot * 100));
      setW((cur) => cur.map((v, j) => (j === i ? a + d : j === i + 1 ? b - d : v)));
    };
    const up = () => {
      el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerup", up);
      setW((cur) => { try { localStorage.setItem("colw:" + storageKey, JSON.stringify(cur)); } catch { /* 저장 불가 */ } return cur; });
    };
    el.addEventListener("pointermove", onMove); el.addEventListener("pointerup", up);
  };
  const reset = () => { setW(evenW()); try { localStorage.removeItem("colw:" + storageKey); } catch { /* 저장 불가 */ } };

  return (
    // 머리 고정: 표 상자 자체가 세로·가로로 스크롤되어야 sticky 머리가 붙는다(가로 스크롤만 있는 상자에서는 머리가 함께 올라가 버린다).
    <div className="max-h-[calc(100dvh-var(--topbar-h)-var(--pagebar-h)-2rem)] overflow-auto">
      <table ref={tableRef} className="w-full table-fixed border-collapse text-sm" style={{ minWidth: minWidth ?? 640 }}>
        <colgroup>{w.map((p, i) => <col key={i} style={{ width: p + "%" }} />)}</colgroup>
        <thead>
          <tr>
            {heads.map((h, i) => {
              const col = i >= off ? shown[i - off] : undefined;
              const drop = col && over?.key === col.key ? (over.after ? "border-r-2 border-r-accent" : "border-l-2 border-l-accent") : "";
              return (
                <th key={col ? col.key : h + i} scope="col" {...(col ? { "data-col": col.key, tabIndex: 0, draggable: onHandle !== i, title: "끌어서 열 순서를 바꿉니다 (키보드: Alt + ← →)" } : {})}
                  className={cn("sticky top-0 z-(--z-sticky) border-b-2 border-border-strong bg-surface py-[9px] text-xs font-semibold whitespace-nowrap text-text-2 select-none", col?.narrow ? "px-1 text-center" : "px-4 text-left", col && "cursor-grab", drop)}
                  onDragStart={col ? (e) => { e.dataTransfer.setData("text/plain", col.key); e.dataTransfer.effectAllowed = "move"; dragKey.current = col.key; } : undefined}
                  onDragEnd={() => { dragKey.current = null; setOver(null); }}
                  onDragOver={col ? (e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); setOver({ key: col.key, after: e.clientX > r.left + r.width / 2 }); } : undefined}
                  onDragLeave={() => setOver(null)}
                  onDrop={col ? (e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain") || dragKey.current; setOver(null); if (!id || id === col.key) return; const r = e.currentTarget.getBoundingClientRect(); move(id, col.key, e.clientX > r.left + r.width / 2); } : undefined}
                  onKeyDown={col ? (e) => {
                    if (!e.altKey || !/^Arrow(Left|Right)$/.test(e.key)) return;
                    e.preventDefault();
                    const k = shown.findIndex((c) => c.key === col.key), j = e.key === "ArrowLeft" ? k - 1 : k + 1, to = shown[j];
                    if (!to) return;
                    focusKey.current = col.key; move(col.key, to.key, e.key === "ArrowRight");
                  } : undefined}>
                  {select && i === 0 ? <Checkbox aria-label="이 쪽 전체 선택" checked={allOn} disabled={select.disabled ?? false} onChange={(e) => select.onToggleAll(rows, e.target.checked)} /> : h}
                  {i < n - 1 && <div onPointerDown={startDrag(i)} onDoubleClick={reset} onMouseEnter={() => setOnHandle(i)} onMouseLeave={() => setOnHandle(null)} title="드래그하여 너비 조절 (더블클릭: 초기화)" className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-row-hover" />}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRow ? (e) => { if (!(e.target as HTMLElement).closest("a,button,label,input")) onRow(r); } : undefined}
              className={cn("border-b border-border last:border-b-0 transition-colors duration-(--dur-fast) hover:bg-row-hover", onRow && "cursor-pointer")}>
              {select && <td className="px-4 py-[11px] align-middle"><Checkbox aria-label={rowKey(r) + " 선택"} checked={select.checked(r)} disabled={select.disabled ?? false} onChange={(e) => select.onToggle(r, e.target.checked)} /></td>}
              {action && <td className="px-4 py-[11px] align-middle">{action(r)}</td>}
              {shown.map((c) => {
                const raw = (r as Record<string, unknown>)[c.key];
                const text = raw == null ? "" : String(raw);
                const v = c.render ? c.render(r) : c.num && text !== "" && Number.isFinite(Number(text)) ? Number(text).toLocaleString("ko-KR") : text;
                return (
                  <td key={c.key} title={typeof v === "string" ? v : undefined} className={cn("overflow-hidden py-[11px] align-middle text-ellipsis whitespace-nowrap", c.narrow ? "px-1 text-center" : "px-4", c.num && "tabular-nums")}>
                    {c.key === "prod_cd" && rowHref ? <a href={rowHref(r)} className="font-semibold text-accent underline underline-offset-2">{v}</a> : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
