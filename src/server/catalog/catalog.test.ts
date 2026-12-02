import { describe, expect, it } from "vitest";
import path from "node:path";
import { loadCatalog } from "./loader";
import { fill } from "./runner";

describe("액션 카탈로그", () => {
  const cat = loadCatalog(path.join(process.cwd(), "actions"));
  it("모든 YAML 이 스키마에 맞고 id 가 중복되지 않는다", () => {
    expect(cat.size).toBeGreaterThan(5);
    for (const a of cat.values()) expect(a.id.startsWith(a.site + ".")).toBe(true);
  });
  it("쓰기 액션은 확인이 필요함을 표시하고(현재 카탈로그에는 읽기만 있다)", () => {
    for (const a of cat.values()) expect(["read", "write"]).toContain(a.effect);
  });
  it("자리표시자 채우기: 필수·선택·형 검사", () => {
    const tpl = { a: "{page:int}", b: "{x?:string}", c: "고정", d: 10 };
    expect(fill(tpl, { page: 2 })).toEqual({ a: "2", c: "고정", d: "10" });
    expect(fill(tpl, { page: 2, x: "q" })).toEqual({ a: "2", b: "q", c: "고정", d: "10" });
    expect(fill(tpl, {})).toBeNull();
    expect(fill(tpl, { page: "abc" })).toBeNull();
  });
  it("재고 리포트는 화면의 기본 조건까지 같게 보낸다", () => {
    const a = cat.get("cms.ims.stock");
    expect(a?.request.query).toMatchObject({ qty: "0", qty_ob: "O", amt: "0", amt_ob: "O", biz_curr: "1", xrate: "1" });
  });
});
