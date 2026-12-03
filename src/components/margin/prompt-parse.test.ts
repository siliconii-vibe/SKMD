import { describe, expect, it } from "vitest";
import { intentChips, parsePrompt, without } from "./prompt-parse";

describe("parsePrompt", () => {
  it("세트코드만 붙여넣으면 코드만 읽는다 (구분자: 공백·쉼표·줄바꿈)", () => {
    const i = parsePrompt("VTP24-Mduo ANSM99-trio2,JSMSM10-spf2\nJSMSM11-7b1  JSMSM03-set2");
    expect(i.codes).toEqual(["VTP24-Mduo", "ANSM99-trio2", "JSMSM10-spf2", "JSMSM11-7b1", "JSMSM03-set2"]);
    expect(i.filter).toBe("all"); expect(i.sort).toBe("input"); expect(i.query).toBe(""); expect(i.lookup).toBe(false);
  });
  it("중복은 합치고 60자를 넘는 코드는 뺀다", () => {
    const i = parsePrompt(`AB-1 AB-1 ${"A".repeat(61)}`);
    expect(i.codes).toEqual(["AB-1"]); expect(i.dup).toBe(1); expect(i.tooLong).toBe(1);
  });
  it("적자·정렬 낱말을 읽는다", () => {
    const i = parsePrompt("VTP24-Mduo ANSM99-trio2 적자만 마진 낮은 순으로 보여줘");
    expect(i.codes).toHaveLength(2); expect(i.filter).toBe("loss"); expect(i.sort).toBe("marginAsc"); expect(i.query).toBe("");
  });
  it("공급가 누락·실패·적정재고 0", () => {
    expect(parsePrompt("단가 없는 번들 찾아줘").filter).toBe("missing");
    expect(parsePrompt("공급가 누락만").filter).toBe("missing");
    expect(parsePrompt("실패한 것만").filter).toBe("error");
    expect(parsePrompt("적정재고 0인 번들").filter).toBe("noIdeal");
    expect(parsePrompt("재고 0 찾기").filter).toBe("noIdeal");
  });
  it("마진 높은 순", () => { expect(parsePrompt("마진 높은 순").sort).toBe("marginDesc"); });
  it("전체조회와 판매중·판매안함", () => {
    const a = parsePrompt("판매중 세트코드 전체 조회");
    expect(a.lookup).toBe(true); expect(a.sale).toEqual({ Y: true, N: false }); expect(a.query).toBe("");
    const b = parsePrompt("판매안함 세트코드 전체조회");
    expect(b.sale).toEqual({ Y: false, N: true });
    const c = parsePrompt("판매중 판매안함 전체조회");
    expect(c.sale).toEqual({ Y: true, N: true });
    expect(parsePrompt("전체조회").sale).toBeNull();
  });
  it("남는 낱말은 검색어", () => {
    const i = parsePrompt("라운드랩 선크림 적자만 보여줘");
    expect(i.query).toBe("라운드랩 선크림"); expect(i.filter).toBe("loss");
  });
  it("칩과 지우기", () => {
    const i = parsePrompt("AB-1 CD-2 적자만 마진 낮은 순");
    expect(intentChips(i).map((c) => c.label)).toEqual(["세트코드 2개", "적자만", "마진 낮은 순"]);
    const j = without(i, new Set(["filter", "sort"] as const));
    expect(j.filter).toBe("all"); expect(j.sort).toBe("input"); expect(j.codes).toHaveLength(2);
  });
});
