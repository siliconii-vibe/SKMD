"use client";
import * as React from "react";
import { Card, EmptyState, InfoHint, Skeleton } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
import type { CalcCtx, Col } from "./margin-calc";
import { MarginRow } from "./margin-row";
import { PAGE_SIZE, type Entry } from "./margin-types";
import { RowMenu, type MenuItem } from "./row-menu";
import { selectionClip } from "./table-export";

type Props = {
  codes: string[]; data: Record<string, Entry>; open: ReadonlySet<string>; page: number; pages: number; onPage: (p: number) => void;
  cols: Col[]; ctx: CalcCtx; siteLabel: string; useBrand: boolean;
  onToggle: (cd: string) => void; onFill: (cd: string) => void; onExpandAll: () => void; onCollapseAll: () => void;
  onDeal: (sku: string) => void; onPromo: (sku: string, v: number | null) => void; onBrand: (sku: string, v: number | null) => void;
  onMoveCol: (id: string, to: string, after: boolean) => void;
};

const th = "sticky top-0 z-(--z-sticky) border-b-2 border-border-strong bg-surface px-4 py-2 text-left text-xs font-semibold whitespace-nowrap text-text-2";
const td = "border-b border-border px-4 py-2.5 text-sm whitespace-nowrap";

export function MarginTable(p: Props) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState<string | null>(null);
  const [mark, setMark] = React.useState<{ id: string; after: boolean } | null>(null);
  const [menu, setMenu] = React.useState<{ x: number; y: number; cd: string } | null>(null);
  const closeMenu = React.useCallback(() => setMenu(null), []);
  const view = p.codes.slice((p.page - 1) * PAGE_SIZE, p.page * PAGE_SIZE);
  const order: string[] = p.cols.map((c) => c.id);

  const isAfter = (e: React.DragEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
  const moveByKey = (e: React.KeyboardEvent, id: string) => {
    if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const i = order.indexOf(id), j = e.key === "ArrowLeft" ? i - 1 : i + 1, to = order[j];
    if (to === undefined) return;
    p.onMoveCol(id, to, e.key === "ArrowRight");
    setTimeout(() => wrap.current?.querySelector<HTMLElement>(`th[data-col="${id}"]`)?.focus(), 0);
  };

  if (!p.codes.length) {
    return <Card><EmptyState small title="표시할 세트코드가 없습니다" desc="세트코드를 입력하고 [불러오기]를 누르거나, 위에서 세트코드 전체조회를 실행하세요." /></Card>;
  }

  const menuEntry = menu ? p.data[menu.cd] : undefined;
  const menuItems: MenuItem[] = menu ? [
    ...(menuEntry?.status === "ok" ? [{ key: "toggle" as const, label: p.open.has(menu.cd) ? "축소" : "확장", run: () => p.onToggle(menu.cd) }] : []),
    { key: "expandAll", label: "전체 확장", run: p.onExpandAll },
    { key: "collapseAll", label: "전체 축소", run: p.onCollapseAll },
  ] : [];

  return (
    <Card>
      <div ref={wrap} className="overflow-x-auto"
        onCopy={(e) => { const w = wrap.current; if (!w) return; const c = selectionClip(w, p.data, p.ctx); if (!c) return; e.clipboardData.setData("text/plain", c.text); e.clipboardData.setData("text/html", c.html); e.preventDefault(); }}
        onContextMenu={(e) => {
          const tr = e.target instanceof Element ? e.target.closest<HTMLElement>("tr[data-sku]") : null;
          if (!tr) return;
          e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, cd: tr.dataset["sku"] ?? "" });
        }}>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={cn(th, "w-10")}><span className="visually-hidden">펼침</span></th>
              {p.cols.map((col) => (
                <th key={col.id} data-col={col.id} data-label={col.label} draggable tabIndex={0}
                  title="끌어서 열 순서를 바꿉니다 (키보드: Alt + ← →)"
                  className={cn(th, "cursor-grab", drag === col.id && "opacity-50",
                    mark?.id === col.id && (mark.after ? "shadow-[inset_-3px_0_0_var(--color-nav-active-bar)]" : "shadow-[inset_3px_0_0_var(--color-nav-active-bar)]"))}
                  onDragStart={(e) => { e.dataTransfer.setData("text/plain", col.id); e.dataTransfer.effectAllowed = "move"; setDrag(col.id); }}
                  onDragEnd={() => { setDrag(null); setMark(null); }}
                  onDragOver={(e) => { e.preventDefault(); setMark({ id: col.id, after: isAfter(e) }); }}
                  onDragLeave={() => setMark(null)}
                  onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); const after = isAfter(e); setMark(null); setDrag(null); if (id && id !== col.id) p.onMoveCol(id, col.id, after); }}
                  onKeyDown={(e) => moveByKey(e, col.id)}>
                  {col.label}
                  {col.id === "margin" && (
                    <span className="ml-1 inline-flex align-middle font-normal">
                      <InfoHint label="쿠폰적용가 계산 보기">
                        <div className="space-y-1">
                          <div><b>쿠폰적용가:</b> 할인가 × (1 − 사이트할인 {p.siteLabel}%){p.useBrand ? " × (1 − 브랜드할인)" : ""}</div>
                          <div><b>타임딜이면:</b> 쿠폰적용가 = 할인가 (쿠폰 없음)</div>
                          <div><b>마진:</b> (쿠폰적용가 − 공급가) ÷ 쿠폰적용가</div>
                          <div><b>공급가:</b> 구성품 평균단가 × 수량의 합</div>
                        </div>
                      </InfoHint>
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((cd) => {
              const e = p.data[cd];
              if (e?.status === "ok") {
                return <MarginRow key={cd} row={e.row} cols={p.cols} ctx={p.ctx} open={p.open.has(cd)} onToggle={() => p.onToggle(cd)} onFill={() => p.onFill(cd)} onDeal={p.onDeal} onPromo={p.onPromo} onBrand={p.onBrand} />;
              }
              const k = p.cols.length + 1;
              return (
                <tr key={cd} data-sku={cd}>
                  <td className={td} />
                  <td className={cn(td, "font-mono text-xs")} data-col="sku">{cd}</td>
                  <td colSpan={k - 2} className={cn(td, e?.status === "error" && "text-danger")} data-col="name">
                    {e?.status === "error" ? e.message : <><Skeleton className="w-40" /><span className="visually-hidden">불러오는 중입니다</span></>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination page={p.page} pages={p.pages} total={p.codes.length} size={PAGE_SIZE}
        onPage={(n) => { p.onPage(n); wrap.current?.scrollIntoView({ block: "start" }); }} />
      {menu && <RowMenu x={menu.x} y={menu.y} items={menuItems} onClose={closeMenu} />}
    </Card>
  );
}
