import { describe, expect, it } from "vitest";
import { parseCodes } from "./parse-codes";

describe("세트코드 읽기", () => {
  it("구분자로 나누고 중복을 합친다", () => {
    const r = parseCodes("VTP24-Mduo, ANSM99-trio2\nJSMSM10-spf2 VTP24-Mduo");
    expect(r.codes).toEqual(["VTP24-Mduo", "ANSM99-trio2", "JSMSM10-spf2"]); expect(r.dup).toBe(1); expect(r.bad).toBe(0);
  });
  it("코드 모양이 아닌 낱말과 너무 긴 코드는 센다", () => {
    const r = parseCodes("적자만 VTS24-bw2 " + "A1".repeat(40));
    expect(r.codes).toEqual(["VTS24-bw2"]); expect(r.bad).toBe(2);
  });
  it("빈 글", () => { expect(parseCodes("  \n ").codes).toEqual([]); });
});
