"use client";
import * as React from "react";
import { Check } from "lucide-react";
import { fillPromo } from "@/lib/api";
import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/inputs";
import { useToast } from "@/components/ui/toast";
import { cn, fmtInt } from "@/lib/utils";
import { promoOf, type CalcCtx } from "./margin-calc";
import type { Row } from "./margin-types";

/** 마진율: 지금처럼 정수 % */
export const pct = (n: number | null): string => (n == null || !Number.isFinite(n) ? "" : Math.round(n * 100) + "%");

/** 단축키 표시용 키 모양 */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex min-w-5 items-center justify-center rounded-tile border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-2xs leading-none font-semibold text-muted", className)}>{children}</kbd>;
}

/** 마진 칸: 적자는 빨간 글자 + 낱말 "적자"를 함께 보여 준다 */
export function MarginValue({ margin, big }: { margin: number | null; big?: boolean }) {
  if (margin == null || !Number.isFinite(margin)) return <span className="text-muted">-</span>;
  const loss = margin < 0;
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-semibold tabular-nums", big && "text-2xl font-bold", loss ? "text-danger" : "text-text")}>
      {pct(margin)}{loss && <span className={cn("font-semibold", big ? "text-sm" : "text-2xs")}>적자</span>}
    </span>
  );
}

/** 타임딜 켜고 끄기 */
export function DealToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={on} title="누르면 타임딜 (쿠폰적용가 = 할인가)" onClick={onToggle}
      className={cn("inline-flex h-6 min-w-16 items-center justify-center gap-1 rounded-pill border px-3 text-xs transition-colors duration-(--dur-fast)",
        on ? "border-accent bg-accent font-bold text-on-accent" : "border-dashed border-border-strong font-medium text-muted hover:border-accent hover:text-accent")}>
      {on && <Check size={12} strokeWidth={3} aria-hidden />}타임딜
    </button>
  );
}

/** 할인가 고치기 + 스타일코리안에 입력(저장 안 함). 숫자를 치는 즉시 계산이 바뀌고, 비우면 원래 가격으로 돌아간다 */
export function PromoEditor({ row, ctx, onPromo, wide }: { row: Row; ctx: CalcCtx; onPromo: (sku: string, v: number | null) => void; wide?: boolean }) {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [draft, setDraft] = React.useState<string | null>(null);
  const [applying, setApplying] = React.useState(false);
  const edited = ctx.promo[row.sku] != null;
  const price = promoOf(ctx, row);

  const change = (text: string) => {
    setDraft(text);
    const v = Number(text);
    if (text !== "" && Number.isFinite(v) && v >= 0) onPromo(row.sku, v === row.price ? null : v);
  };
  const commit = () => {
    if (draft === "") onPromo(row.sku, null);
    setDraft(null);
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

  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("inline-flex", wide ? "w-36" : "w-28")}>
        <Input sm type="number" min={0} step={100} aria-label={`${row.sku} 할인가`}
          className={cn("text-right tabular-nums", (edited || draft !== null) && "border-info font-semibold text-info")}
          title={edited ? `고친 값입니다 (원래 ${fmtInt(row.price)}). 비우면 원래 가격으로 돌아갑니다.` : "직접 고칠 수 있습니다 (스타일코리안 가격은 바뀌지 않습니다)"}
          value={draft ?? (price == null ? "" : String(Math.round(price)))}
          onChange={(e) => change(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      </span>
      <Button size="sm" variant="secondary" disabled={!edited} loading={applying} lockedReason={edited ? lockFor(["sk"]) : null}
        title="스타일코리안 상품 수정 화면에 할인가를 입력만 합니다. 저장은 하지 않습니다." onClick={() => void apply()}>반영</Button>
    </span>
  );
}

/** 번들별 브랜드할인 % (비우면 공통 값) */
export function BrandEditor({ sku, ctx, onBrand }: { sku: string; ctx: CalcCtx; onBrand: (sku: string, v: number | null) => void }) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const change = (text: string) => {
    setDraft(text);
    const v = Number(text);
    if (text !== "" && Number.isFinite(v)) onBrand(sku, v);
  };
  const commit = () => {
    if (draft === "") onBrand(sku, null);
    setDraft(null);
  };
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex w-20">
        <Input sm type="number" min={0} max={100} step={0.1} className="text-right tabular-nums" aria-label={`${sku} 브랜드할인 %`} placeholder={String(ctx.brandAll)}
          title={`비워 두면 공통 브랜드할인 % (${ctx.brandAll}%)가 적용됩니다`}
          value={draft ?? (ctx.brand[sku] ?? "").toString()}
          onChange={(e) => change(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      </span>
      <span className="text-text-2">%</span>
    </span>
  );
}
