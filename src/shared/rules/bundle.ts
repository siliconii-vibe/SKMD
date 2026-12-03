// 구성상품들 → 번들 등록 값 계산 (기존 bundle.js 에서 그대로 옮김 — 비즈니스 규칙은 바꾸지 않는다)
import type { BundleDraft, BundlePart, MissingPart, StockInfo, StockResult, StockRow } from "../types";

const PRODUCT_URL = "https://www.stylekorean.com/product/";
const GIFT_CATEGORY = "Skincare › Moisturizer › Special Gift Sets"; // 구성품 분류가 서로 다를 때

/** 쉼표 제거 후 숫자. 비었거나 숫자가 아니면 null */
export function num(s: unknown): number | null {
  const str = String(s ?? "");
  const n = Number(str.replace(/,/g, ""));
  return str.trim() !== "" && Number.isFinite(n) ? n : null;
}
const strip = (n: string) => String(n).replace(/^\s*\[[^\]]*\]\s*/, "").trim();
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
const same = (a: string[]) => a.every((x) => x === a[0]);

/**
 * 번들 재고 산정 (SK-WH 가용재고 + 최근 14일 온라인 판매수량 기준. 프로모션은 보통 7일이라 14일이면 충분)
 *  1) 구성품마다 최근 14일 판매량이 한꺼번에 나간다고 보고 가용재고에서 먼저 뺀다 (DEMAND_BUFFER로 배수 조절, 현재 1배)
 *  2) 남은 수량 ÷ 번들당 구성 수량 = 그 구성품이 받쳐줄 수 있는 번들 수, 그중 가장 작은 값이 기준
 *  3) 기준의 80%만 재고로 입력(내림). 단, 원래 가용재고 기준 번들 수의 80%를 넘을 수 없다.
 */
const DEMAND_BUFFER = 1;
const SAFETY = 0.8;
export function stock(parts: { code: string; qty: number }[], info: StockInfo): StockResult {
  const warn: string[] = [];
  const rows: StockRow[] = parts.map((p) => {
    const i = info[p.code] ?? { avail: 0, salesRecent: 0 };
    const avail = Math.max(0, Number(i.avail) || 0);
    const sales = Math.max(0, Number(i.salesRecent) || 0);
    const reserve = Math.ceil(sales * DEMAND_BUFFER);
    const net = Math.max(0, avail - reserve);
    return { code: p.code, qty: p.qty, avail, sales, reserve, net, rawSets: Math.floor(avail / p.qty), netSets: Math.floor(net / p.qty) };
  });
  const first = rows[0];
  if (!first) return { qty: 0, cap: 0, by: "", rows, warn: ["구성품이 없습니다."] };
  const low = rows.reduce((a, b) => (b.netSets < a.netSets ? b : a), first);
  const rawMin = Math.min(...rows.map((r) => r.rawSets));
  const qty = Math.max(0, Math.min(Math.floor(low.netSets * SAFETY), Math.floor(rawMin * SAFETY)));
  if (qty === 0) warn.push(`재고를 0으로 입력합니다. 기준 구성품 ${low.code}: 가용재고 ${low.avail}, 최근 14일 판매 ${low.sales}.`);
  return { qty, cap: rawMin, by: low.code, rows, warn };
}

/**
 * 번들 등록 값 계산. missing = 스타일코리안 어드민에 없는 구성품: 중단하지 않고 건너뛰며 경고로 남긴다.
 *  가격(판매가·시중가)은 부분합이 되므로 비우고(과소 등록 방지), 부피중량도 비운다. 무게는 누락분을 CMS 중량으로 더한다.
 *  분류는 고정 분류, 설명 헤더·링크·사양·성분은 찾은 구성품만. 이 경우 초안은 partial 이라 실제 등록할 수 없다.
 */
export function build(cd: string, parts: BundlePart[], missing: MissingPart[] = []): BundleDraft {
  const warn: string[] = [];
  const sum = (f: (p: BundlePart) => number | null): number | "" => {
    let t = 0;
    for (const p of parts) {
      const v = f(p);
      if (v === null) return "";
      t += v * p.qty;
    }
    return Math.round(t * 1000) / 1000;
  };
  const brands = parts.map((p) => p.sk.brandIdx);
  const brand = same(brands.map((b) => b.toLowerCase())) ? (brands[0] ?? "") : "STYLEKOREAN";
  let weight = sum((p) => num(p.sk.s2_weight) ?? num(p.weight));
  let measure = sum((p) => num(p.sk.s2_prod_measure));
  if (missing.length) {
    const w2 = missing.reduce<number | null>((t, m) => { const w = num(m.weight); return t === null || w === null ? null : t + w * m.qty; }, 0);
    weight = weight === "" || w2 === null ? "" : Math.round((weight + w2) * 1000) / 1000;
    measure = "";
  }
  if (weight === "") warn.push("무게가 없는 구성상품이 있어 무게를 비웠습니다.");
  if (measure === "" && !missing.length) warn.push("부피중량이 없는 구성상품이 있어 부피중량을 비웠습니다.");
  const price = sum((p) => num(p.sk.it_price));
  void price;
  let cust = sum((p) => num(p.sk.it_cust_price));
  if (missing.length) {
    cust = "";
    warn.push("판매가·시중가·부피중량은 구성품 누락으로 계산하지 못해 비워 두었습니다. 어드민 화면에서 직접 입력하세요.");
  } else if (cust === "") warn.push("시중가를 계산하지 못했습니다. (할인율 0% 등록에는 시중가가 필요합니다)");
  const stockV: number | "" = "";
  const sellable: number | "" = ""; // 재고는 stock() 에서 CMS 기준으로 따로 산정
  // 상품분류: 구성품이 모두 같으면 그 분류, 다르면 고정 분류
  const category = !missing.length && same(parts.map((p) => p.sk.ca_id3)) ? (parts[0]?.sk.ca_id3 ?? "") : GIFT_CATEGORY; // 누락 구성품의 분류를 모르므로 고정 분류
  for (const m of missing) warn.push(`구성품 ${m.code}(${m.name ?? ""})가 스타일코리안 어드민에 없어 상품상세를 붙여넣지 못했습니다. 그 구성품의 링크·사양·사용법·성분·썸네일 이미지도 반영되지 않았습니다.`);
  if (missing.length) warn.push("분류는 고정 분류로 두었고, 브랜드·HS/HTS 코드는 찾은 구성품 기준입니다. 어드민 화면에서 확인하세요.");
  for (const [k, l] of [["hs_code", "HS Code"], ["hts_code", "HTS Code"]] as const) {
    if (!same(parts.map((p) => p.sk[k]))) warn.push(`${l}가 달라 첫 상품 값을 썼습니다.`);
  }
  type TextKey = "specifications" | "how_to_use" | "key_ingredients" | "ingredients";
  const text = (k: TextKey) => parts.filter((p) => p.sk[k]).map((p) => (parts.length > 1 ? `**${strip(p.sk.it_name)}**\n` : "") + p.sk[k]).join("\n\n");
  // 상품설명 최상단: 전체 구성품과 각 상품 링크 (링크는 스타일코리안 상품 IT ID 기준)
  const links = parts.map((p) => ({ id: String(p.sk.it_id || "").trim(), name: p.sk.it_name }));
  const bad = links.find((l) => !/^\d+$/.test(l.id));
  const empty: BundleDraft["fields"] = {
    s2_product_code: cd, s2_weight: "", s2_prod_measure: "", hs_code: "", hts_code: "", specifications: "", how_to_use: "", key_ingredients: "", ingredients: "",
    it_price: "", it_cust_price: "", it_stock_qty: "",
  };
  const partial = missing.length > 0;
  if (bad) return { warn, brand, stock: stockV, sellable, category, desc: "", links: [], linkError: bad.name, partial, fields: empty };
  const head =
    "<p><strong>This Bundle Includes:</strong></p>" +
    parts.map((p, i) => `<p>${esc(links[i]?.name ?? "")}${p.qty > 1 ? ` (x${p.qty})` : ""} → <a href="${PRODUCT_URL}${links[i]?.id ?? ""}">Learn More</a></p>`).join("");
  const firstPart = parts[0];
  return {
    warn, brand, stock: stockV, sellable, category, partial,
    links: links.map((l) => PRODUCT_URL + l.id),
    desc: head + parts.map((p) => p.sk.desc).join(""),
    fields: {
      s2_product_code: cd, s2_weight: weight, s2_prod_measure: measure, hs_code: firstPart?.sk.hs_code ?? "", hts_code: firstPart?.sk.hts_code ?? "",
      specifications: text("specifications"), how_to_use: text("how_to_use"), key_ingredients: text("key_ingredients"), ingredients: text("ingredients"),
      it_price: cust, it_cust_price: cust, it_stock_qty: stockV, // 할인율 0%: 판매가를 시중가(구성품 시중가 합)와 같게 등록한다
    },
  };
}
