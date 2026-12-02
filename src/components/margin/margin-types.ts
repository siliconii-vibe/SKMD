import type { MarginResponse } from "@/shared/types";

// 표의 한 행 (원본의 data Map 값)
export type CompRow = { code: string; name: string; qty: number; ucost: number; skAvail?: number | null | undefined; opoAvail?: number | null | undefined };
export type Row = {
  sku: string; name: string; price: number | null; msrp: number | null; stock: number | null;
  ideal?: number | undefined; idealBy?: string | undefined;
  cost?: number | null | undefined; costMissing?: string[] | undefined; comps?: CompRow[] | undefined;
  /** 전체조회로 들어와 이름·가격만 있는 행 */
  partial?: boolean | undefined;
  filling?: boolean | undefined; costing?: boolean | undefined; costTried?: boolean | undefined; calcError?: string | undefined;
};
export type Entry = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; row: Row };
export const okEntry = (row: Row): Entry => ({ status: "ok", row });

export const PAGE_SIZE = 30;

export function rowFromMargin(r: MarginResponse): Row {
  return {
    sku: r.sku, name: r.name, price: r.price, msrp: r.msrp, stock: r.stock, ideal: r.ideal, idealBy: r.idealBy,
    cost: r.cost, costMissing: r.costMissing, comps: r.comps.map((c) => ({ code: c.code, name: c.name, qty: c.qty, ucost: c.ucost, skAvail: c.skAvail, opoAvail: c.opoAvail })),
  };
}
