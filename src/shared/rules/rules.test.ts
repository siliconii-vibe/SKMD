import { describe, expect, it } from "vitest";
import fx from "./fixtures/baseline-rules.json";
import { build, stock, num } from "./bundle";
import { formatName, hasVolume, supplementName } from "./format";
import { calcMargin, sumCost } from "./margin";
import { detectMime, expandThumbItems } from "./thumb";
import { prefixGroups } from "./prefix";
import type { BundlePart, StockInfo } from "../types";

// fixtures/baseline-rules.json = 기준 구현이 낸 입력·기대값 (규칙을 바꾸면 의도한 변경인지 확인하고 갱신한다).
describe("번들 값 계산 (기준 결과와 같다)", () => {
  for (const key of ["build1", "build2"] as const) {
    it(key, () => {
      const f = fx[key];
      const out = build("T", f.in as unknown as BundlePart[]);
      const exp = f.out;
      expect(out.brand).toBe(exp.brand);
      expect(out.category).toBe(exp.category);
      expect(out.warn).toEqual(exp.warn);
      expect(out.desc).toBe(exp.desc);
      expect(out.links).toEqual(exp.links);
      expect(out.fields).toEqual(exp.fields);
    });
  }
  it("구성품 누락: 가격·부피중량을 비우고 경고, 무게는 CMS 중량으로 합산, 고정 분류, partial", () => {
    const [a, b] = fx.build1.in as unknown as BundlePart[];
    if (!a || !b) throw new Error("fixture");
    const out = build("T", [a], [{ code: b.code, qty: b.qty, weight: b.weight, name: "Item 2" }]);
    expect(out.partial).toBe(true);
    expect(out.fields.it_price).toBe("");
    expect(out.fields.it_cust_price).toBe("");
    expect(out.fields.s2_prod_measure).toBe("");
    expect(out.fields.s2_weight).toBe(243); // A 80g×2 + B(CMS) 83g×1
    expect(out.category).toBe("Skincare › Moisturizer › Special Gift Sets");
    expect(out.warn.some((w) => w.includes("구성품 B(Item 2)가 스타일코리안 어드민에 없어 상품상세를 붙여넣지 못했습니다"))).toBe(true);
    expect(out.desc.includes("Item 2")).toBe(false); // 없는 구성품은 설명 헤더·링크에 넣지 않는다
    expect(build("T", [a, b]).partial).toBe(false);
  });
  it("구성품 ID가 숫자가 아니면 linkError", () => {
    const parts = fx.build1.in as unknown as BundlePart[];
    const bad = parts.map((p, i) => (i === 0 ? { ...p, sk: { ...p.sk, it_id: "abc" } } : p));
    expect(build("T", bad).linkError).toBe(parts[0]?.sk.it_name);
  });
});

describe("재고 산정 (80% · 최근 14일 판매 차감)", () => {
  for (const key of ["stock1", "stock0"] as const) {
    it(key, () => {
      const f = fx[key];
      const out = stock(f.in.parts, f.in.info as unknown as StockInfo);
      expect(out).toEqual(f.out);
    });
  }
  it("빈 구성은 0", () => expect(stock([], {}).qty).toBe(0));
});

describe("상품명 표기 규칙", () => {
  for (const c of fx.format) it(c.in, () => expect(formatName(c.in)).toBe(c.out));
  for (const c of fx.hasVolume) it("hasVolume " + c.in, () => expect(hasVolume(c.in)).toBe(c.out));
  for (const c of fx.supplement) {
    it("supplement " + c.in.name, () => {
      const out = supplementName(c.in.name, c.in.parts as unknown as BundlePart[]);
      expect(out.name).toBe(c.out.name);
      expect(out.added).toBe(c.out.added);
      expect(out.reason).toBe((c.out as { reason?: string }).reason);
    });
  }
});

describe("숫자·마진·썸네일 보조 규칙", () => {
  it("num", () => { expect(num("1,234")).toBe(1234); expect(num("")).toBeNull(); expect(num("x")).toBeNull(); expect(num(null)).toBeNull(); });
  it("마진: 쿠폰·타임딜·할인율", () => {
    const r = calcMargin({ price: 10000, msrp: 12500, cost: 6000, timeDeal: false, sitePct: 25, brandPct: 0 });
    expect(r.coupon).toBe(7500); expect(r.margin).toBeCloseTo(0.2); expect(r.disc).toBeCloseTo(0.2);
    expect(calcMargin({ price: 10000, msrp: 12500, cost: 6000, timeDeal: true, sitePct: 25, brandPct: 10 }).coupon).toBe(10000);
    expect(calcMargin({ price: null, msrp: null, cost: null, timeDeal: false, sitePct: 0, brandPct: 0 })).toEqual({ coupon: null, margin: null, disc: null });
    expect(calcMargin({ price: 10000, msrp: 10000, cost: 1, timeDeal: false, sitePct: 25, brandPct: 10 }).coupon).toBeCloseTo(6750);
  });
  it("sumCost", () => expect(sumCost([{ ucost: 1000.555, qty: 2 }, { ucost: 3, qty: 1 }])).toBe(2004.11));
  it("expandThumbItems", () => {
    expect(expandThumbItems([{ url: "a", qty: 2 }, { url: "b", qty: 1 }]).length).toBe(3);
    expect(expandThumbItems([{ url: "a", qty: 9 }, { url: "b", qty: 9 }]).length).toBe(2);
    expect(() => expandThumbItems([{ url: "", qty: 1 }])).toThrow();
    expect(() => expandThumbItems([])).toThrow();
  });
  it("detectMime", () => {
    expect(detectMime(Buffer.from("<html>aaaaaaaa"))).toBeNull();
    expect(detectMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectMime(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(detectMime(Buffer.from("RIFF1234WEBPxxxx"))).toBe("image/webp");
  });
});

describe("앞부분 묶음 조회 (prefixGroups)", () => {
  it("첫 하이픈까지 같은 코드는 공통 앞부분으로 묶는다", () => {
    expect(prefixGroups(["ANSM99-SCMW", "ANSM99-SCIG", "ANSM99-SCZ", "VTP24-M", "JSMSM10-A", "JSMSM11-B", "PLAIN"])).toEqual([
      { prefix: "ANSM99-SC", codes: ["ANSM99-SCMW", "ANSM99-SCIG", "ANSM99-SCZ"] },
      { prefix: "VTP24-M", codes: ["VTP24-M"] },
      { prefix: "JSMSM10-A", codes: ["JSMSM10-A"] },
      { prefix: "JSMSM11-B", codes: ["JSMSM11-B"] },
      { prefix: "PLAIN", codes: ["PLAIN"] },
    ]);
  });
  it("같은 코드는 한 번만 넣는다", () => {
    expect(prefixGroups(["A-1", "A-1", "A-12"])).toEqual([{ prefix: "A-1", codes: ["A-1", "A-12"] }]);
  });
});
