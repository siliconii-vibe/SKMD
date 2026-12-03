"use client";
import * as React from "react";
import { ChevronRight, CircleAlert, Check } from "lucide-react";
import { fillPromo } from "@/lib/api";
import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/inputs";
import { Badge, Skeleton } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { cn, fmtInt } from "@/lib/utils";
import { calcRow, NUM_COLS, promoOf, type CalcCtx, type Col } from "./margin-calc";
import { isLowMargin } from "./margin-stats";
import { CompsPanel } from "./comps-panel";
import type { Row } from "./margin-types";

const pct = (n: number | null) => (n == null || !Number.isFinite(n) ? "" : Math.round(n * 100) + "%");
const td = "border-b border-border px-4 py-2.5 text-sm whitespace-nowrap";

type Props = {
  row: Row; cols: Col[]; ctx: CalcCtx; open: boolean; low: number;
  onToggle: () => void; onFill: () => void; onDeal: (sku: string) => void;
  onPromo: (sku: string, v: number | null) => void; onBrand: (sku: string, v: number | null) => void;
};

export function MarginRow({ row, cols, ctx, open, low, onToggle, onFill, onDeal, onPromo, onBrand }: Props) {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [promoDraft, setPromoDraft] = React.useState<string | null>(null);
  const [brandDraft, setBrandDraft] = React.useState<string | null>(null);
  const [applying, setApplying] = React.useState(false);

  const preview = promoDraft === null ? undefined : promoDraft === "" ? row.price : Number(promoDraft); // 입력 중인 할인가로 즉시 재계산
  const c = calcRow(ctx, row, preview !== undefined && Number.isFinite(preview) ? preview : undefined);
  const edited = ctx.promo[row.sku] != null;
  const price = promoOf(ctx, row);
  const costMissing = row.costMissing ?? [];
  const flag = c.margin != null && c.margin < 0 ? "danger" : isLowMargin(c.margin, low) ? "warning" : null; // 마진 낮은 행 표시

  const commitPromo = () => {
    if (promoDraft === null) return;
    const v = promoDraft === "" ? null : Number(promoDraft);
    setPromoDraft(null);
    onPromo(row.sku, v == null || !Number.isFinite(v) || v === row.price ? null : v);
  };
  const commitBrand = () => {
    if (brandDraft === null) return;
    const v = brandDraft === "" ? null : Number(brandDraft);
    setBrandDraft(null);
    onBrand(row.sku, v == null || !Number.isFinite(v) ? null : v);
  };
  const apply = async () => {
    const v = ctx.promo[row.sku];
    if (v == null) return;
    setApplying(true);
    try {
      const r = await fillPromo(row.sku, v);
      toast(`${row.sku}: 스타일코리안 수정 화면에 판매가 ${fmtInt(Number(r.after))}을 입력했습니다 (기존 ${fmtInt(Number(r.before))}). 저장은 하지 않았습니다.`, "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "입력하지 못했습니다.", "error");
    } finally { setApplying(false); }
  };

  const cells: Record<Col["id"], React.ReactNode> = {
    sku: <span className="font-mono text-xs">{row.sku}</span>,
    name: <span className="block max-w-80 truncate" title={row.name}>{row.name}</span>,
    deal: (
      <button type="button" aria-pressed={c.td} title="누르면 타임딜 (쿠폰적용가 = 할인가)" onClick={() => onDeal(row.sku)}
        className={cn("inline-flex h-6 min-w-16 items-center justify-center gap-1 rounded-pill border px-3 text-xs transition-colors duration-(--dur-fast)",
          c.td ? "border-accent bg-accent font-bold text-on-accent" : "border-dashed border-border-strong font-medium text-muted hover:border-accent hover:text-accent")}>
        {c.td && <Check size={12} strokeWidth={3} aria-hidden />}타임딜
      </button>
    ),
    msrp: fmtInt(row.msrp),
    price: (
      <span className="inline-flex items-center gap-1">
        <span className="inline-flex w-28">
          <Input sm type="number" min={0} step={100} aria-label={`${row.sku} 할인가`}
            className={cn("text-right tabular-nums", (edited || promoDraft !== null) && "border-info font-semibold text-info")}
            title={edited ? `고친 값입니다 (원래 ${fmtInt(row.price)}). 비우면 원래 가격으로 돌아갑니다.` : "직접 고칠 수 있습니다 (스타일코리안 가격은 바뀌지 않습니다)"}
            value={promoDraft ?? (price == null ? "" : String(Math.round(price)))}
            onChange={(e) => setPromoDraft(e.target.value)} onBlur={commitPromo}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        </span>
        <Button size="sm" variant="secondary" disabled={!edited} loading={applying} lockedReason={edited ? lockFor(["sk"]) : null}
          title="스타일코리안 상품 수정 화면에 할인가를 입력만 합니다. 저장은 하지 않습니다." onClick={() => void apply()}>반영</Button>
      </span>
    ),
    brand: (
      <span className="inline-flex items-center gap-1">
        <span className="inline-flex w-20">
          <Input sm type="number" min={0} max={100} step={0.1} className="text-right tabular-nums" aria-label={`${row.sku} 브랜드할인 %`} placeholder={String(ctx.brandAll)}
            title={`비워 두면 위의 브랜드할인 % (${ctx.brandAll}%)가 적용됩니다`}
            value={brandDraft ?? (ctx.brand[row.sku] ?? "").toString()}
            onChange={(e) => setBrandDraft(e.target.value)} onBlur={commitBrand}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        </span>
        <span className="text-text-2">%</span>
      </span>
    ),
    coupon: fmtInt(c.coupon),
    cost: row.cost != null ? (
      <span title={costMissing.length ? `평균단가가 없는 구성품: ${costMissing.join(", ")}` : undefined}>{fmtInt(row.cost)}{costMissing.length ? " *" : ""}</span>
    ) : row.filling || row.costing ? <Skeleton className="w-12" /> : row.calcError ? (
      <span title={row.calcError} className="inline-flex text-danger"><CircleAlert size={14} aria-label={row.calcError} /></span>
    ) : "",
    margin: c.margin == null || !Number.isFinite(c.margin) ? "" : c.margin < 0 ? <Badge tone="danger">{pct(c.margin)} 적자</Badge>
      : isLowMargin(c.margin, low) ? <Badge tone="warning">{pct(c.margin)} 낮음</Badge> : <span className="font-semibold">{pct(c.margin)}</span>,
    disc: pct(c.disc),
    sales: "", qty: "",
    ideal: (
      <span title={`적정재고: 기준 구성품 ${row.idealBy ?? "-"} (SK-WH 가용재고 − 최근 14일 판매량, 그 80%)`}>
        <span className={cn("block font-semibold", row.ideal === 0 && "text-danger")}>{fmtInt(row.ideal)}</span>
        {row.stock != null && <span className="block text-2xs text-muted">현재 {fmtInt(row.stock)}</span>}
      </span>
    ),
  };

  return (
    <>
      <tr data-sku={row.sku} aria-expanded={open}
        onClick={(e) => { if (e.target instanceof Element && e.target.closest("button,input")) return; onToggle(); }}
        className={cn("cursor-pointer transition-colors duration-(--dur-fast) hover:bg-row-hover", open && "bg-surface-2")}>
        <td className={cn(td, "w-10 py-2 pr-0 pl-3", open ? "shadow-[inset_3px_0_0_var(--color-nav-active-bar)]" : flag === "danger" ? "shadow-[inset_3px_0_0_var(--color-danger)]" : flag === "warning" && "shadow-[inset_3px_0_0_var(--color-warning)]")}>
          <Button variant="secondary" size="icon-sm" aria-expanded={open} aria-label={`${row.sku} 구성품 ${open ? "접기" : "펼치기"}`} title={open ? "구성품 접기" : "구성품 펼치기"} onClick={onToggle}>
            <ChevronRight size={16} className={cn("transition-transform duration-(--dur-fast)", open && "rotate-90")} aria-hidden />
          </Button>
        </td>
        {cols.map((col) => (
          <td key={col.id} data-col={col.id} className={cn(td, "tabular-nums", NUM_COLS.has(col.id) && "text-right", open && "font-semibold")}>{cells[col.id]}</td>
        ))}
      </tr>
      {open && (
        <tr>
          <td colSpan={cols.length + 1} className="border-b border-border bg-surface-2 p-0"><CompsPanel row={row} onFill={onFill} /></td>
        </tr>
      )}
    </>
  );
}
