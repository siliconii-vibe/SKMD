import { describe, expect, it } from "vitest";
import { buildFacts, summarize, topic } from "./answer-facts";
import type { CalcCtx } from "./margin-calc";
import { okEntry, type Entry } from "./margin-types";

const ctx: CalcCtx = { site: 25, useBrand: false, brandAll: 0, brand: {}, deal: {}, promo: {} };
const row = (sku: string, o: { price?: number; cost?: number; missing?: string[] } = {}) =>
  okEntry({ sku, name: sku, price: o.price ?? 10000, msrp: 12000, stock: 1, cost: o.cost ?? 5000, ...(o.missing ? { costMissing: o.missing } : {}) });

describe("요약 문장", () => {
  it("적자·누락·실패를 센다", () => {
    const data: Record<string, Entry> = {
      A1: row("A1"), B2: row("B2", { cost: 20000 }), C3: row("C3", { missing: ["x", "y"] }), D4: { status: "error", message: "찾지 못했습니다." },
    };
    const f = buildFacts(["A1", "B2", "C3", "D4"], data, ctx);
    expect(f.ok).toBe(3); expect(f.loss.map((x) => x.code)).toEqual(["B2"]); expect(f.missing).toEqual([{ code: "C3", comps: ["x", "y"] }]); expect(f.errors).toHaveLength(1);
    const text = summarize(f, { showIdeal: false }).map((s) => s.map((x) => (typeof x === "string" ? x : "n" in x ? x.n : x.code)).join("")).join(" ");
    expect(text).toContain("4개 중 3개를 불러왔어요.");
    expect(text).toContain("C3은 구성품 2개의 단가가 없어");
  });
  it("조사", () => { expect(topic("trio2")).toBe("는"); expect(topic("7b1")).toBe("은"); expect(topic("set2")).toBe("는"); });
});
