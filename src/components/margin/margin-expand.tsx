"use client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { cn, fmtInt } from "@/lib/utils";
import type { Row } from "./margin-types";

function Stock({ v }: { v: number | null | undefined }) {
  return <span className={cn("tabular-nums", v != null && v <= 0 && "font-semibold text-danger")}>{v == null ? "-" : fmtInt(v)}{v != null && v <= 0 && <span className="ml-1 text-2xs">품절</span>}</span>;
}

/** 행 아래로 펼쳐지는 구성품: 코드 · 상품명 · 수량 · 평균단가 · 금액 · SK 가용재고 · 오포 가용재고, 합계(= 공급가). 엑셀의 행 그룹 펼치기와 같은 모양 */
export function ExpandedRow({ row, onFill }: { row: Row; onFill: (cd: string) => void }) {
  const comps = row.comps;
  const missing = new Set(row.costMissing ?? []);
  const calculating = row.filling || row.costing;
  if (!comps) {
    return (
      <div className="px-4 py-3">
        {calculating
          ? <div role="status" aria-busy="true" className="space-y-2"><span className="visually-hidden">구성품 정보를 불러오는 중입니다</span><Skeleton className="w-1/2" /><Skeleton className="w-2/5" /></div>
          : (
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
              <span>구성품·공급가·마진은 계산 후 표시됩니다.</span>
              <Button size="sm" onClick={() => onFill(row.sku)}>계산</Button>
              {row.calcError && <span className="text-danger">{row.calcError}</span>}
            </div>
          )}
      </div>
    );
  }
  return (
    <div className="px-4 py-3">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-left text-xs text-muted">
            <th scope="col" className="w-36 py-1 pr-3 font-semibold">구성품 코드</th>
            <th scope="col" className="py-1 pr-3 font-semibold">상품명</th>
            <th scope="col" className="w-14 py-1 pr-3 text-right font-semibold">수량</th>
            <th scope="col" className="w-24 py-1 pr-3 text-right font-semibold">평균단가</th>
            <th scope="col" className="w-24 py-1 pr-3 text-right font-semibold">금액</th>
            <th scope="col" className="w-24 py-1 pr-3 text-right font-semibold">SK 가용</th>
            <th scope="col" className="w-24 py-1 text-right font-semibold">오포 가용</th>
          </tr>
        </thead>
        <tbody>
          {comps.map((k) => (
            <tr key={k.code} className="border-t border-border">
              <td className="py-1.5 pr-3 font-mono text-xs"><span className="block truncate" title={k.code}>{k.code}</span></td>
              <td className="py-1.5 pr-3"><span className="block truncate" title={k.name}>{k.name}</span></td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{k.qty}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{missing.has(k.code) ? <span className="font-semibold text-warning">단가 없음</span> : k.ucost === 0 ? <span className="font-semibold text-text-2" title="평균단가가 0원인 구성품(무상 제공)">FOC</span> : fmtInt(k.ucost)}</td>
              <td className="py-1.5 pr-3 text-right font-semibold tabular-nums">{missing.has(k.code) ? "-" : fmtInt(k.ucost * k.qty) || "0"}</td>
              <td className="py-1.5 pr-3 text-right"><Stock v={k.skAvail} /></td>
              <td className="py-1.5 text-right"><Stock v={k.opoAvail} /></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-border-strong">
            <td colSpan={4} className="py-1.5 pr-3 text-right text-xs font-semibold text-text-2">합계 (= 공급가)</td>
            <td className="py-1.5 pr-3 text-right font-bold tabular-nums">{fmtInt(row.cost)}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
