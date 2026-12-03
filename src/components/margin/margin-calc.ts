import { calcMargin, clampPct } from "@/shared/rules/margin";
import type { Row } from "./margin-types";

// 화면 설정 → 계산 입력. 계산식 자체는 shared/rules/margin.ts 의 calcMargin 을 쓴다.
export type CalcCtx = {
  site: number; useBrand: boolean; brandAll: number;
  brand: Record<string, number>; deal: Record<string, boolean>; promo: Record<string, number>;
};

/** 번들별 값이 있으면 그 값, 비우면 위의 공통 % */
export const brandPctOf = (ctx: CalcCtx, sku: string): number => (ctx.useBrand ? clampPct(ctx.brand[sku] ?? ctx.brandAll) : 0);
/** 화면에서 고친 할인가가 있으면 그 값 (스타일코리안 가격은 바뀌지 않는다) */
export const promoOf = (ctx: CalcCtx, row: Row): number | null => ctx.promo[row.sku] ?? row.price;

export function calcRow(ctx: CalcCtx, row: Row, price?: number | null) {
  const p = price === undefined ? promoOf(ctx, row) : price;
  const td = !!ctx.deal[row.sku];
  return { td, ...calcMargin({ price: p, msrp: row.msrp, cost: row.cost ?? null, timeDeal: td, sitePct: ctx.site, brandPct: brandPctOf(ctx, row.sku) }) };
}

// 열 정의 (순서는 머리글을 끌어서 바꾼다)
type ColId = "sku" | "name" | "deal" | "msrp" | "price" | "brand" | "coupon" | "cost" | "margin" | "disc" | "sales" | "qty" | "ideal";
export type Col = { id: ColId; label: string };

export function buildColumns(o: { site: number; useBrand: boolean; showIdeal: boolean; colOrder: string[] }): Col[] {
  const defs: (Col & { on?: boolean })[] = [
    { id: "sku", label: "SKU" }, { id: "name", label: "상품명" }, { id: "deal", label: "타임딜" },
    { id: "msrp", label: "MSRP (시중가)" }, { id: "price", label: "할인가" }, { id: "brand", label: "브랜드할인", on: o.useBrand },
    { id: "coupon", label: `쿠폰적용가 ${clampPct(o.site)}%${o.useBrand ? " + 브랜드" : ""}` }, { id: "cost", label: "공급가" }, { id: "margin", label: "마진" },
    { id: "disc", label: "할인율" }, { id: "sales", label: "지난 28일 매출" }, { id: "qty", label: "지난 28일 판매량" }, { id: "ideal", label: "적정재고", on: o.showIdeal },
  ];
  const vis = defs.filter((c) => c.on !== false);
  const ids: string[] = vis.map((c) => c.id);
  const order = o.colOrder.filter((i, k, a) => ids.includes(i) && a.indexOf(i) === k);
  ids.forEach((id, k) => { // 새로 생긴 열은 기본 위치 근처에 넣는다
    if (order.includes(id)) return;
    const prev = ids.slice(0, k).reverse().find((p) => order.includes(p));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, id);
  });
  return order.flatMap((id) => { const c = vis.find((x) => x.id === id); return c ? [{ id: c.id, label: c.label }] : []; });
}

/** 숫자 열: 머리글·칸을 오른쪽으로 맞춘다 */
export const NUM_COLS: ReadonlySet<string> = new Set(["msrp", "price", "brand", "coupon", "cost", "margin", "disc", "sales", "qty", "ideal"]);
