// 번들 마진 계산 (기존 화면 수식 — 마진 시트와 같다)
//  할인가 = 스타일코리안 판매가, MSRP = 시중가, 쿠폰적용가 = 할인가 × (1−사이트와이드쿠폰%) × (1−브랜드할인%) (타임딜이면 할인가 그대로)
//  공급가 = Σ 구성품 평균단가×수량, 마진 = (쿠폰적용가−공급가)÷쿠폰적용가, 할인율 = 1−할인가÷MSRP

export type MarginInput = {
  price: number | null; msrp: number | null; cost: number | null;
  timeDeal: boolean; sitePct: number; brandPct: number;
};
export type MarginOutput = { coupon: number | null; margin: number | null; disc: number | null };

export const clampPct = (v: unknown): number => Math.min(100, Math.max(0, Number(v) || 0));

export function calcMargin(i: MarginInput): MarginOutput {
  const p = i.price;
  const coupon = p == null ? null : i.timeDeal ? p : p * (1 - clampPct(i.sitePct) / 100) * (1 - clampPct(i.brandPct) / 100);
  return {
    coupon,
    margin: coupon && i.cost != null ? (coupon - i.cost) / coupon : null,
    disc: i.msrp && p != null ? 1 - p / i.msrp : null,
  };
}

/** 구성품 공급가 합 (소수 둘째 자리 반올림) */
export function sumCost(comps: { ucost: number; qty: number }[]): number {
  return Math.round(comps.reduce((s, x) => s + x.ucost * x.qty, 0) * 100) / 100;
}
