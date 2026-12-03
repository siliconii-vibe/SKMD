import { describe, expect, it } from "vitest";
import { buildFacts, histogram, lowestMargins, topic } from "./margin-facts";
import type { CalcCtx } from "./margin-calc";
import { okEntry, type Entry } from "./margin-types";

const ctx: CalcCtx = { site: 25, useBrand: false, brandAll: 0, brand: {}, deal: {}, promo: {} };
const row = (sku: string, o: { price?: number; cost?: number; missing?: string[] } = {}) =>
  okEntry({ sku, name: sku, price: o.price ?? 10000, msrp: 12000, stock: 1, cost: o.cost ?? 5000, ...(o.missing ? { costMissing: o.missing } : {}) });

describe("대시보드 집계", () => {
  const data: Record<string, Entry> = {
    A1: row("A1"), B2: row("B2", { cost: 20000 }), C3: row("C3", { missing: ["x", "y"] }), D4: { status: "error", message: "찾지 못했습니다. (D4)" },
  };
  const f = buildFacts(["A1", "B2", "C3", "D4"], data, ctx);
  it("적자·누락·실패를 센다", () => {
    expect(f.ok).toBe(3); expect(f.loss.map((x) => x.code)).toEqual(["B2"]);
    expect(f.missing).toEqual([{ code: "C3", comps: ["x", "y"] }]);
    expect(f.errors).toEqual([{ code: "D4", message: "찾지 못했습니다." }]);
  });
  it("평균은 행별 마진의 단순 평균 (공급가 누락 번들은 뺀다)", () => {
    const ms = f.rows.filter((r) => r.code !== "C3").flatMap((r) => (r.margin == null ? [] : [r.margin]));
    expect(f.avgN).toBe(2); expect(f.avg).toBeCloseTo(ms.reduce((a, b) => a + b, 0) / 2, 10);
  });
  it("분포는 10%p 묶음, 적자는 0 아래 구간", () => {
    const bins = histogram(f.rows);
    expect(bins.reduce((a, b) => a + b.count, 0)).toBe(3);
    expect(bins.filter((b) => b.hi <= 0).reduce((a, b) => a + b.count, 0)).toBe(1);
  });
  it("낮은 순 자르기", () => { expect(lowestMargins(f.rows, 1).map((x) => x.code)).toEqual(["B2"]); });
  it("마진이 하나도 없으면 비어 있다", () => { expect(histogram([])).toEqual([]); expect(buildFacts([], {}, ctx).avg).toBeNull(); });
  it("조사", () => { expect(topic("trio2")).toBe("는"); expect(topic("7b1")).toBe("은"); expect(topic("set2")).toBe("는"); });
});
