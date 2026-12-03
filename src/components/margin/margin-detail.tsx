"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { ChevronDown, ChevronUp, CircleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/misc";
import { cn, fmtInt } from "@/lib/utils";
import { calcRow, type CalcCtx } from "./margin-calc";
import { BrandEditor, DealToggle, MarginValue, PromoEditor } from "./margin-parts";
import type { Entry, Row } from "./margin-types";

type Handlers = {
  ctx: CalcCtx;
  onDeal: (sku: string) => void; onPromo: (sku: string, v: number | null) => void; onBrand: (sku: string, v: number | null) => void;
  onFill: (cd: string) => void;
};
type Props = Handlers & {
  code: string; entry: Entry | undefined; mobile: boolean; className?: string;
  onClose: () => void; onPrev: (() => void) | null; onNext: (() => void) | null;
};

/** 재고 칸: 0 이하는 빨간 글자 + 낱말로 같이 알린다 */
function Stock({ label, v }: { label: string; v: number | null | undefined }) {
  return (
    <span className="inline-flex items-baseline gap-1 text-xs text-muted">{label}
      {v == null ? <span>-</span> : <span className={cn("font-semibold tabular-nums", v <= 0 ? "text-danger" : "text-text-2")}>{fmtInt(v)}{v <= 0 && <span className="ml-1 text-2xs">품절</span>}</span>}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-0.5"><dt className="text-xs text-muted">{label}</dt><dd className="text-base font-semibold text-text tabular-nums">{children}</dd></div>;
}
function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-t border-border px-4 py-4">
      <div className="flex items-center justify-between gap-2"><h3 className="text-xs font-semibold tracking-wide text-muted">{title}</h3>{aside}</div>
      {children}
    </section>
  );
}

/** 상세 본문: 마진 한눈에 · 가격 조정 · 계산 근거 · 구성품 · 적정재고 */
function Body({ row, h }: { row: Row; h: Handlers }) {
  const c = calcRow(h.ctx, row);
  const comps = row.comps;
  const missing = new Set(row.costMissing ?? []);
  const calculating = row.filling || row.costing;
  const needsCalc = !comps && !calculating;
  return (
    <>
      <div className="space-y-4 px-4 pb-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col gap-1"><span className="text-xs text-muted">마진</span>{calculating ? <Skeleton className="h-6 w-20" /> : <MarginValue margin={c.margin} big />}</div>
          {(row.costMissing?.length ?? 0) > 0 && <Badge tone="warning">단가 없는 구성품 {row.costMissing?.length}개</Badge>}
        </div>
        <dl className="grid grid-cols-3 gap-x-3 gap-y-3">
          <Fact label="쿠폰적용가">{fmtInt(c.coupon) || "-"}</Fact>
          <Fact label="공급가">{row.cost != null ? fmtInt(row.cost) : calculating ? <Skeleton className="mt-1.5 w-14" /> : "-"}</Fact>
          <Fact label="할인율">{c.disc != null && Number.isFinite(c.disc) ? Math.round(c.disc * 100) + "%" : "-"}</Fact>
          <Fact label="할인가">{fmtInt(row.price) || "-"}</Fact>
          <Fact label="MSRP (시중가)">{fmtInt(row.msrp) || "-"}</Fact>
        </dl>
      </div>

      <Section title={`구성품${comps ? ` ${comps.length}개` : ""}`}>
        {comps && (
          <>
            <ul className="divide-y divide-border rounded-control border border-border">
              {comps.map((k) => (
                <li key={k.code} className="space-y-1 px-3 py-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0"><span className="block font-mono text-2xs text-muted">{k.code}</span><span className="block text-sm text-text">{k.name}</span></span>
                    <span className="shrink-0 text-right text-sm tabular-nums text-text-2">
                      {missing.has(k.code) ? <span className="font-semibold text-warning">단가 없음</span> : <>{fmtInt(k.ucost)} × {k.qty}</>}
                      <span className="block font-semibold text-text">{fmtInt(k.ucost * k.qty)}</span>
                    </span>
                  </div>
                  <div className="flex gap-4"><Stock label="SK 가용재고" v={k.skAvail} /><Stock label="오포 가용재고" v={k.opoAvail} /></div>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between text-sm"><span className="font-semibold text-text-2">합계 (= 공급가)</span><span className="font-bold text-text tabular-nums">{fmtInt(row.cost)}</span></div>
          </>
        )}
        {calculating && !comps && <div role="status" aria-busy="true" className="space-y-2"><span className="visually-hidden">구성품 정보를 불러오는 중입니다</span><Skeleton className="w-3/4" /><Skeleton className="w-1/2" /><Skeleton className="w-2/3" /></div>}
        {needsCalc && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>구성품·공급가·마진은 계산 후 표시됩니다.</span>
            <Button size="sm" onClick={() => h.onFill(row.sku)}>계산</Button>
            {row.calcError && <span className="text-danger">{row.calcError}</span>}
          </div>
        )}
      </Section>

      {(row.ideal !== undefined || row.stock != null) && (
        <Section title="적정재고">
          <dl className="grid grid-cols-2 gap-3">
            <Fact label="적정재고"><span className={cn(row.ideal === 0 && "text-danger")}>{fmtInt(row.ideal) || "-"}</span></Fact>
            <Fact label="현재 재고">{fmtInt(row.stock) || "-"}</Fact>
          </dl>
          <p className="text-xs leading-[1.55] text-muted">기준 구성품 <span className="font-mono">{row.idealBy ?? "-"}</span> · SK-WH 가용재고 − 최근 14일 판매량, 그 80%</p>
        </Section>
      )}
      <Section title="가격 조정">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm">
          <span className="flex items-center gap-2"><span className="text-text-2">타임딜</span><DealToggle on={c.td} onToggle={() => h.onDeal(row.sku)} /></span>
          <span className="flex items-center gap-2"><span className="text-text-2">할인가</span><PromoEditor row={row} ctx={h.ctx} onPromo={h.onPromo} wide /></span>
          {h.ctx.useBrand && <span className="flex items-center gap-2"><span className="text-text-2">브랜드할인</span><BrandEditor sku={row.sku} ctx={h.ctx} onBrand={h.onBrand} /></span>}
        </div>
        <p className="text-xs text-muted">할인가를 고쳐도 스타일코리안 가격은 바뀌지 않습니다. [반영]을 누르면 수정 화면에 입력만 하고 저장은 하지 않습니다.</p>
      </Section>

      <Section title="계산 근거">
        <ul className="space-y-1.5 text-xs leading-[1.55] text-text-2">
          <li><b className="font-semibold text-text">쿠폰적용가</b> = {c.td ? "타임딜이라 쿠폰 없이 할인가 그대로" : <>할인가 × (1 − 사이트할인 {h.ctx.site}%){h.ctx.useBrand ? " × (1 − 브랜드할인)" : ""}</>}</li>
          <li><b className="font-semibold text-text">마진</b> = (쿠폰적용가 − 공급가) ÷ 쿠폰적용가</li>
          <li><b className="font-semibold text-text">공급가</b> = 구성품 평균단가 × 수량의 합</li>
        </ul>
      </Section>

    </>
  );
}

/** 상세 내용 전체(머리글 + 본문). 위·아래 화살표로 이웃 행을 넘겨 본다 */
function Content({ p }: { p: Props }) {
  const e = p.entry;
  const row = e?.status === "ok" ? e.row : null;
  return (
    <>
      <div className="flex items-start gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-xs text-muted">{p.code}</div>
          {p.mobile
            ? <D.Title className="mt-0.5 line-clamp-2 text-md leading-tight font-bold text-text">{row?.name ?? p.code}</D.Title>
            : <h2 className="mt-0.5 line-clamp-2 text-md leading-tight font-bold text-text">{row?.name ?? (e?.status === "error" ? "불러오지 못했습니다" : "불러오는 중")}</h2>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="위 행 보기" disabled={!p.onPrev} onClick={() => p.onPrev?.()}><ChevronUp size={16} aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="아래 행 보기" disabled={!p.onNext} onClick={() => p.onNext?.()}><ChevronDown size={16} aria-hidden /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="상세 닫기" onClick={p.onClose}><X size={16} aria-hidden /></Button>
        </div>
      </div>
      {row && <Body row={row} h={p} />}
      {e?.status === "error" && (
        <div role="alert" className="mx-4 mb-4 flex items-start gap-2 rounded-control border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          <CircleAlert size={16} className="mt-0.5" aria-hidden /><span>{e.message}</span>
        </div>
      )}
      {(!e || e.status === "loading") && <div role="status" aria-busy="true" className="space-y-3 px-4 pb-4"><span className="visually-hidden">불러오는 중입니다</span><Skeleton className="h-6 w-24" /><Skeleton className="w-3/4" /><Skeleton className="w-1/2" /></div>}
    </>
  );
}

/** 마스터-디테일의 상세: 넓은 화면은 표 오른쪽에 붙고, 좁은 화면은 아래에서 올라오는 시트 */
export function MarginDetail(p: Props) {
  if (p.mobile) {
    return (
      <D.Root open onOpenChange={(o) => { if (!o) p.onClose(); }}>
        <D.Portal>
          <D.Overlay className="pop-in fixed inset-0 z-(--z-modal-overlay) bg-overlay" />
          <D.Content aria-describedby={undefined} className="pop-in fixed inset-x-0 bottom-0 z-(--z-modal) flex max-h-[85dvh] flex-col overflow-hidden rounded-t-card border border-border bg-surface shadow-pop">
            <div className="min-h-0 flex-1 overflow-auto"><Content p={p} /></div>
          </D.Content>
        </D.Portal>
      </D.Root>
    );
  }
  return (
    <aside aria-label="번들 상세" className={cn("slide-in sticky top-(--topbar-h) flex min-h-0 w-2/5 shrink-0 flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card", p.className)}
      onKeyDown={(e) => { if (e.key === "Escape") p.onClose(); }}>
      <div className="min-h-0 flex-1 overflow-auto"><Content p={p} /></div>
    </aside>
  );
}
