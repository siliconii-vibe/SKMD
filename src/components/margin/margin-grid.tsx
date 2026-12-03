"use client";
import * as React from "react";
import { ChevronDown, ChevronRight, CircleAlert } from "lucide-react";
import { EmptyState, InfoHint, Skeleton } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { cn, fmtInt } from "@/lib/utils";
import { calcRow, NUM_COLS, type CalcCtx, type Col } from "./margin-calc";
import { hasMissingCost, hasNoIdeal, isLoss } from "./margin-stats";
import { BrandEditor, DealToggle, MarginValue, PromoEditor, pct } from "./margin-parts";
import { ExpandedRow } from "./margin-expand";
import { PAGE_SIZE, type Entry, type Row } from "./margin-types";
import { selectionClip } from "./table-export";

type Props = {
  /** 지금 쪽에서 보여 줄 번들코드(필터·정렬 적용 뒤)와 전체 건수 */
  view: string[]; total: number; data: Record<string, Entry>; page: number; pages: number; onPage: (p: number) => void;
  cols: Col[]; ctx: CalcCtx; siteLabel: string; useBrand: boolean;
  /** 펼쳐 둔 행(엑셀의 행 그룹 펼치기처럼 행 아래로 구성품이 열린다) */
  open: ReadonlySet<string>; onToggle: (cd: string) => void; onFill: (cd: string) => void;
  onDeal: (sku: string) => void; onPromo: (sku: string, v: number | null) => void; onBrand: (sku: string, v: number | null) => void;
  onMoveCol: (id: string, to: string, after: boolean) => void;
  className?: string;
};

const th = "sticky top-0 z-(--z-sticky) border-b border-border-strong bg-surface-2 px-2.5 py-2 text-left align-bottom text-xs leading-tight font-semibold text-text-2 select-none";
const td = "overflow-hidden border-b border-border px-2.5 py-2 text-sm whitespace-nowrap tabular-nums";
/** 열 폭: 1440px 화면에서 가로 스크롤 없이 핵심 열이 다 보이도록 고정폭 (상품명이 남는 폭을 쓰고 말줄임) */
const COL_W: Record<string, string> = {
  sku: "w-30", name: "", deal: "w-22", msrp: "w-20", price: "w-44", brand: "w-28", coupon: "w-24", cost: "w-24", margin: "w-20", disc: "w-18", sales: "w-18", qty: "w-18", ideal: "w-24",
};
/** 행 맨 앞의 얇은 표시: 선택 > 적자 > 공급가 누락 */
const BAR = { sel: "shadow-[inset_3px_0_0_var(--color-nav-active-bar)]", loss: "shadow-[inset_3px_0_0_var(--color-danger)]", warn: "shadow-[inset_3px_0_0_var(--color-warning)]" } as const;

/** 한 행의 칸 내용 */
function cellsOf(row: Row, ctx: CalcCtx, p: Pick<Props, "onDeal" | "onPromo" | "onBrand">): Record<Col["id"], React.ReactNode> {
  const c = calcRow(ctx, row);
  const missing = row.costMissing ?? [];
  return {
    sku: <span className="block truncate font-mono text-xs" title={row.sku}>{row.sku}</span>,
    name: <span className="block truncate" title={row.name}>{row.name}</span>,
    deal: <DealToggle on={c.td} onToggle={() => p.onDeal(row.sku)} />,
    msrp: fmtInt(row.msrp),
    price: <PromoEditor row={row} ctx={ctx} onPromo={p.onPromo} />,
    brand: <BrandEditor sku={row.sku} ctx={ctx} onBrand={p.onBrand} />,
    coupon: fmtInt(c.coupon),
    cost: row.cost != null ? (
      <span title={missing.length ? `평균단가가 없는 구성품: ${missing.join(", ")}` : undefined}>{fmtInt(row.cost)}{missing.length ? " *" : ""}</span>
    ) : row.filling || row.costing ? <Skeleton className="ml-auto w-12" /> : row.calcError ? (
      <span title={row.calcError} className="inline-flex text-danger"><CircleAlert size={14} aria-label={row.calcError} /></span>
    ) : "",
    margin: <MarginValue margin={c.margin} />,
    disc: pct(c.disc),
    sales: "", qty: "",
    ideal: (
      <span title={`적정재고: 기준 구성품 ${row.idealBy ?? "-"} (SK-WH 가용재고 − 최근 14일 판매량, 그 80%)`}>
        <span className={cn("block font-semibold", row.ideal === 0 && "text-danger")}>{fmtInt(row.ideal)}</span>
        {row.stock != null && <span className="block text-2xs text-muted">현재 {fmtInt(row.stock)}</span>}
      </span>
    ),
  };
}

/** 데이터 그리드: 고정 머리글 · 고정 첫 열 · 행 펼침(▸/▾, 아래로 구성품) · ↑↓ 이동 · 열 끌어서 순서 바꾸기 */
export function MarginGrid(p: Props) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState<string | null>(null);
  const [mark, setMark] = React.useState<{ id: string; after: boolean } | null>(null);
  const order: string[] = p.cols.map((c) => c.id);
  const tabRow = p.view[0];

  const isAfter = (e: React.DragEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
  const moveByKey = (e: React.KeyboardEvent, id: string) => {
    if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const i = order.indexOf(id), j = e.key === "ArrowLeft" ? i - 1 : i + 1, to = order[j];
    if (to === undefined) return;
    p.onMoveCol(id, to, e.key === "ArrowRight");
    setTimeout(() => wrap.current?.querySelector<HTMLElement>(`th[data-col="${id}"]`)?.focus(), 0);
  };

  /** 행에서: ↑↓ 이동 · Enter/Space 펼치기·접기 · Esc 접기 */
  const rowKey = (e: React.KeyboardEvent<HTMLTableRowElement>, cd: string) => {
    if (e.target !== e.currentTarget) return; // 칸 안의 입력·버튼은 건드리지 않는다
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = (n: Element | null) => (e.key === "ArrowDown" ? n?.nextElementSibling : n?.previousElementSibling) as HTMLElement | null | undefined;
      let next = step(e.currentTarget);
      while (next && !next.dataset["sku"]) next = step(next); // 펼친 구성품 줄은 건너뛴다
      next?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault(); p.onToggle(cd);
    } else if (e.key === "Escape" && p.open.has(cd)) {
      p.onToggle(cd);
    }
  };

  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card", p.className)}>
      <div ref={wrap} className="relative isolate min-h-0 flex-1 overflow-auto"
        onCopy={(e) => { const w = wrap.current; if (!w) return; const c = selectionClip(w, p.data, p.ctx); if (!c) return; e.clipboardData.setData("text/plain", c.text); e.clipboardData.setData("text/html", c.html); e.preventDefault(); }}>
        <table role="grid" aria-label="번들 마진 표" className="w-full table-fixed border-collapse text-sm">
          <thead>
            <tr>
              {p.cols.map((col, i) => (
                <th key={col.id} data-col={col.id} data-label={col.label} draggable tabIndex={0} scope="col"
                  title="끌어서 열 순서를 바꿉니다 (키보드: Alt + ← →)"
                  className={cn(th, COL_W[col.id], "cursor-grab", i === 0 && "left-0", NUM_COLS.has(col.id) && "text-right", drag === col.id && "opacity-50",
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
            {p.view.map((cd, idx) => {
              const e = p.data[cd];
              const isOpen = p.open.has(cd);
              // 막 채워진 행이 부드럽게 나타나도록 상태가 바뀌면 새로 그린다 (묶음 안에서 위에서부터 차례로)
              const fade = { animationDelay: `calc(var(--dur-stagger) * ${idx % 10})` };
              const rowProps = {
                "data-sku": cd, tabIndex: tabRow === cd ? 0 : -1, "aria-expanded": isOpen, onKeyDown: (ev: React.KeyboardEvent<HTMLTableRowElement>) => rowKey(ev, cd),
              };
              if (e?.status === "ok") {
                const c = calcRow(p.ctx, e.row);
                const bar = isOpen ? BAR.sel : isLoss(c.margin) ? BAR.loss : hasMissingCost(e.row) || hasNoIdeal(e.row) ? BAR.warn : "";
                const cells = cellsOf(e.row, p.ctx, p);
                const chev = isOpen ? <ChevronDown size={14} className="mr-1 inline shrink-0 text-muted" aria-hidden /> : <ChevronRight size={14} className="mr-1 inline shrink-0 text-muted" aria-hidden />;
                return (
                  <React.Fragment key={cd + ":ok"}>
                    <tr {...rowProps} style={fade}
                      onClick={(ev) => { if (ev.target instanceof Element && ev.target.closest("button,input,select")) return; p.onToggle(cd); }}
                      className={cn("fade-in group cursor-pointer bg-surface transition-colors duration-(--dur-fast) hover:bg-row-hover focus-visible:outline-offset-[-2px]", isOpen && "bg-surface-2 hover:bg-row-hover")}>
                      {p.cols.map((col, i) => (
                        <td key={col.id} data-col={col.id}
                          className={cn(td, NUM_COLS.has(col.id) && "text-right", i === 0 && cn("sticky left-0 bg-inherit", bar), isOpen && "font-semibold")}>
                          {i === 0 ? <span className="flex items-center">{chev}<span className="min-w-0 flex-1">{cells[col.id]}</span></span> : cells[col.id]}
                        </td>
                      ))}
                    </tr>
                    {isOpen && (
                      <tr className="bg-surface-2">
                        <td colSpan={p.cols.length} className="border-b border-border p-0 whitespace-normal"><ExpandedRow row={e.row} onFill={p.onFill} /></td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              }
              const failed = e?.status === "error";
              return (
                <tr key={cd + (failed ? ":err" : ":wait")} {...rowProps} style={failed ? fade : undefined}
                  className={cn("group bg-surface hover:bg-row-hover focus-visible:outline-offset-[-2px]", failed && "fade-in bg-danger-soft")}>
                  {failed ? (
                    <>
                      <td className={cn(td, "sticky left-0 bg-inherit font-mono text-xs", BAR.loss)} data-col="sku">{cd}</td>
                      <td className={cn(td, "text-danger")} data-col="name" colSpan={Math.max(1, p.cols.length - 1)}>
                        <span className="inline-flex items-center gap-2"><CircleAlert size={14} aria-hidden /><b className="font-semibold">불러오지 못했습니다</b><span>{e.message}</span></span>
                      </td>
                    </>
                  ) : p.cols.map((col, i) => (
                    <td key={col.id} data-col={col.id} className={cn(td, NUM_COLS.has(col.id) && "text-right", i === 0 && "sticky left-0 bg-inherit")}>
                      {col.id === "sku" ? <span className="font-mono text-xs">{cd}</span> : <Skeleton className={cn(col.id === "name" ? "w-40" : "w-12", NUM_COLS.has(col.id) && "ml-auto")} />}
                      {i === 0 && <span className="visually-hidden">불러오는 중입니다</span>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {p.view.length === 0 && <EmptyState small title="조건에 맞는 번들이 없습니다" desc="필터나 검색어를 바꿔 보세요." />}
      </div>
      <Pagination page={p.page} pages={p.pages} total={p.total} size={PAGE_SIZE}
        onPage={(n) => { p.onPage(n); wrap.current?.scrollTo({ top: 0 }); }} />
    </div>
  );
}
