"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

// 5.9 표 — 머리는 배경 없이 아래 2px 강한 보더, 셀 nowrap, 행 hover, 머리 고정. 숫자는 왼쪽 정렬 + 고정폭 숫자.
// 열 너비는 머리 오른쪽 끝을 끌어서 바꾸고(더블클릭 = 초기화) 브라우저에 저장한다.
export type Col<R> = { key: string; label: string; num?: boolean; render?: (r: R) => React.ReactNode };

function readWidths(key: string, n: number): number[] {
  try {
    const w: unknown = JSON.parse(localStorage.getItem("colw:" + key) ?? "null");
    if (Array.isArray(w) && w.length === n && w.every((v) => typeof v === "number" && v > 0) && Math.abs((w as number[]).reduce((a, v) => a + v, 0) - 100) <= 1) return w as number[];
  } catch { /* 저장값 없음 */ }
  return Array<number>(n).fill(100 / n);
}

export function DataTable<R>({ cols, rows, rowKey, onRow, action, actionLabel = "실행", storageKey, minWidth, rowHref }: {
  cols: Col<R>[]; rows: R[]; rowKey: (r: R) => string; onRow?: (r: R) => void; action?: (r: R) => React.ReactNode; actionLabel?: string; storageKey: string; minWidth?: number; rowHref?: (r: R) => string;
}) {
  const heads = (action ? [actionLabel] : []).concat(cols.map((c) => c.label));
  const n = heads.length;
  const [w, setW] = React.useState<number[]>(() => Array<number>(n).fill(100 / n));
  const tableRef = React.useRef<HTMLTableElement>(null);
  React.useEffect(() => { const t = setTimeout(() => setW(readWidths(storageKey, n)), 0); return () => clearTimeout(t); }, [storageKey, n]);

  const startDrag = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const x0 = e.clientX, tot = tableRef.current?.offsetWidth ?? 1, a = w[i] ?? 0, b = w[i + 1] ?? 0;
    const min = Math.min(40 / tot * 100, (a + b) / 2);
    const move = (m: PointerEvent) => {
      const d = Math.max(min - a, Math.min(b - min, (m.clientX - x0) / tot * 100));
      setW((cur) => cur.map((v, j) => (j === i ? a + d : j === i + 1 ? b - d : v)));
    };
    const up = () => {
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up);
      setW((cur) => { try { localStorage.setItem("colw:" + storageKey, JSON.stringify(cur)); } catch { /* 저장 불가 */ } return cur; });
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
  };
  const reset = () => { setW(Array<number>(n).fill(100 / n)); try { localStorage.removeItem("colw:" + storageKey); } catch { /* 저장 불가 */ } };

  return (
    <div className="overflow-x-auto">
      <table ref={tableRef} className="w-full table-fixed border-collapse text-sm" style={{ minWidth: minWidth ?? 640 }}>
        <colgroup>{w.map((p, i) => <col key={i} style={{ width: p + "%" }} />)}</colgroup>
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th key={h + i} scope="col" className="sticky top-0 z-(--z-sticky) relative border-b-2 border-border-strong bg-surface px-4 py-[9px] text-left text-xs font-semibold whitespace-nowrap text-text-2 select-none">
                {h}
                {i < n - 1 && <div onPointerDown={startDrag(i)} onDoubleClick={reset} title="드래그하여 너비 조절 (더블클릭: 초기화)" className="absolute top-0 right-0 h-full w-2 cursor-col-resize hover:bg-row-hover" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRow ? (e) => { if (!(e.target as HTMLElement).closest("a,button")) onRow(r); } : undefined}
              className={cn("border-b border-border last:border-b-0 transition-colors duration-(--dur-fast) hover:bg-row-hover", onRow && "cursor-pointer")}>
              {action && <td className="px-4 py-[11px] align-middle">{action(r)}</td>}
              {cols.map((c) => {
                const raw = (r as Record<string, unknown>)[c.key];
                const text = raw == null ? "" : String(raw);
                const v = c.render ? c.render(r) : c.num && text !== "" && Number.isFinite(Number(text)) ? Number(text).toLocaleString("ko-KR") : text;
                return (
                  <td key={c.key} title={typeof v === "string" ? v : undefined} className={cn("overflow-hidden px-4 py-[11px] align-middle text-ellipsis whitespace-nowrap", c.num && "tabular-nums")}>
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
