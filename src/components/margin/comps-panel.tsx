"use client";
import { Button } from "@/components/ui/button";
import { Badge, SkeletonBlock } from "@/components/ui/misc";
import { cn, fmtInt } from "@/lib/utils";
import type { Row } from "./margin-types";

const th = "px-4 py-2 text-xs font-semibold text-text-2 border-b-2 border-border-strong whitespace-nowrap";
const td = "px-4 py-2 border-b border-border text-sm whitespace-nowrap tabular-nums text-right";
const HEAD: { label: string; num: boolean }[] = [
  { label: "구성품", num: false }, { label: "상품명", num: false }, { label: "수량", num: true }, { label: "평균단가", num: true },
  { label: "소계 (수량×단가)", num: true }, { label: "SK 가용재고", num: true }, { label: "오포 가용재고", num: true },
];

/** 재고 칸: 0 이하는 빨간 글자 + 낱말로 같이 알린다 */
function Stock({ v }: { v: number | null | undefined }) {
  if (v == null) return <span className="text-muted">-</span>;
  return <span className={cn(v <= 0 && "font-semibold text-danger")}>{fmtInt(v)}{v <= 0 && <span className="ml-1 text-2xs">품절</span>}</span>;
}

/** 펼친 행 아래의 구성품 패널: 소계와 합계(= 공급가)를 함께 보여 준다 */
export function CompsPanel({ row, onFill }: { row: Row; onFill: () => void }) {
  const comps = row.comps;
  const missing = new Set(row.costMissing ?? []);
  const total = comps?.reduce((s, k) => s + k.ucost * k.qty, 0) ?? 0;
  return (
    <div className="m-3 ml-12 overflow-hidden rounded-control border border-border border-l-4 border-l-nav-active-bar bg-surface shadow-card max-md:ml-3">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-sm font-semibold text-text">
        <span>구성품 <span className="tabular-nums">{comps?.length ?? 0}</span>개</span>
        <span className="font-mono text-xs font-medium text-muted">{row.sku}</span>
        {missing.size > 0 && <Badge tone="warning">단가 없는 구성품 {missing.size}개</Badge>}
      </div>
      {comps && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>{HEAD.map((h) => <th key={h.label} className={cn(th, h.num ? "text-right" : "text-left")}>{h.label}</th>)}</tr>
            </thead>
            <tbody>
              {comps.map((k) => (
                <tr key={k.code}>
                  <td className={cn(td, "text-left font-mono text-xs")}>{k.code}</td>
                  <td className={cn(td, "text-left")}>{k.name}</td>
                  <td className={td}>{k.qty}</td>
                  <td className={td}>{missing.has(k.code) ? <span className="font-semibold text-warning">단가 없음</span> : fmtInt(k.ucost)}</td>
                  <td className={td}>{fmtInt(k.ucost * k.qty)}</td>
                  <td className={td}><Stock v={k.skAvail} /></td>
                  <td className={td}><Stock v={k.opoAvail} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className={cn(td, "font-semibold text-text-2")}>합계 (= 공급가)</td>
                <td className={cn(td, "font-bold text-text")}>{fmtInt(total)}</td>
                <td colSpan={2} className={td} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {!comps && row.filling && <SkeletonBlock rows={2} label="구성품 정보를 불러오는 중입니다" />}
      {!comps && !row.filling && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-muted">
          <span>구성품·공급가·마진은 계산 후 표시됩니다.</span>
          <Button size="sm" onClick={onFill}>계산</Button>
          {row.calcError && <span className="text-danger">{row.calcError}</span>}
        </div>
      )}
    </div>
  );
}
