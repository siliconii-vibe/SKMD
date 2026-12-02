"use client";
import { Button } from "@/components/ui/button";
import { SkeletonBlock } from "@/components/ui/misc";
import { fmtInt } from "@/lib/utils";
import type { Row } from "./margin-types";

const th = "px-4 py-2 text-left text-xs font-semibold text-text-2 border-b-2 border-border-strong";
const td = "px-4 py-2 border-b border-border text-sm whitespace-nowrap tabular-nums";

/** 펼친 행 아래의 구성품 패널 */
export function CompsPanel({ row, onFill }: { row: Row; onFill: () => void }) {
  const comps = row.comps;
  return (
    <div className="m-3 ml-12 overflow-hidden rounded-control border border-border border-l-4 border-l-nav-active-bar bg-surface shadow-card">
      <div className="border-b border-border px-4 py-2 text-sm font-semibold text-text">구성품 <span className="tabular-nums">{comps?.length ?? 0}</span>개 · {row.sku}</div>
      {comps && (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>{["구성품", "상품명", "수량", "평균단가", "SK 가용재고", "오포 가용재고"].map((x) => <th key={x} className={th}>{x}</th>)}</tr>
          </thead>
          <tbody>
            {comps.map((k) => (
              <tr key={k.code}>
                <td className={td + " font-mono text-xs"}>{k.code}</td>
                <td className={td}>{k.name}</td>
                <td className={td}>{k.qty}</td>
                <td className={td}>{fmtInt(k.ucost)}</td>
                <td className={td}>{fmtInt(k.skAvail)}</td>
                <td className={td}>{fmtInt(k.opoAvail)}</td>
              </tr>
            ))}
          </tbody>
        </table>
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
