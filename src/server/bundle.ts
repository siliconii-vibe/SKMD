import "server-only";
// 번들 시험 입력·등록·썸네일·마진
// 실제 등록(submit)은 호출자가 사람의 확인을 받은 뒤에만 true 로 부른다. 기본은 시험 입력(저장 안 함).
import { isFail, type Fail } from "./aside";
import * as C from "./cms";
import * as K from "./sk";
import * as T from "./thumb";
import { marginRaw } from "./margin-api";
import { build, stock as stockCalc } from "@/shared/rules/bundle";
import { formatName, hasVolume, supplementName } from "@/shared/rules/format";
import { sumCost } from "@/shared/rules/margin";
import type { BundlePart, BundleResponse, MarginResponse, MissingPart } from "@/shared/types";

export type BundleOutcome = { res: BundleResponse; webp: Buffer };

export async function bundle(cd: string, submit: boolean, onPhase: (p: string) => void = () => undefined): Promise<BundleOutcome | Fail> {
  onPhase("구성 확인 (CMS 상품구성)");
  const c = await C.cmps(cd);
  if (isFail(c)) return c;
  if (!c.rows.length) return { error: "CMPS_NONE" };
  const dup = await K.find(cd);
  if (isFail(dup)) return dup;
  if (dup.rows.length && submit) return { error: "SK_DUP" };
  const parts: BundlePart[] = [];
  const missing: MissingPart[] = []; // 스타일코리안 어드민에 없는 구성품(SK_NONE): 중단하지 않고 건너뛰며 경고로 남긴다
  onPhase("구성품 읽기 (스타일코리안 어드민)");
  for (const r of c.rows) {
    const code = String(r.prod_cd).trim();
    const qty = Number(r.qty);
    if (!(Number.isInteger(qty) && qty > 0)) return { error: "CMPS_QTY", detail: code };
    const sk = await K.read(code);
    if (isFail(sk)) {
      if (sk.error === "SK_NONE") { missing.push({ code, qty, weight: r.weight, name: r.prod_nm }); continue; }
      return { ...sk, detail: code };
    }
    parts.push({ code, qty, weight: r.weight, sk });
  }
  if (!parts.length) return { error: "SK_NONE", detail: missing.map((m) => m.code).join(", ") }; // 전부 없으면 만들 재료가 없다
  if (missing.length && submit) return { error: "SK_PARTIAL", detail: missing.map((m) => m.code).join(", ") }; // 구성품 누락 상태로는 실제 등록 금지
  const d = build(cd, parts, missing);
  if (d.linkError) return { error: "SK_SOURCE", detail: "구성상품 ID를 읽지 못했습니다: " + d.linkError };
  onPhase("재고 산정 (CMS 가용재고·판매량)");
  // 재고: CMS SK-WH 가용재고와 최근 14일 판매량으로 보수적으로 산정 (스타일코리안 화면의 재고값은 쓰지 않는다)
  const allParts = [...parts, ...missing]; // 재고는 CMS 기준이라 스타일코리안에 없는 구성품도 반드시 포함한다(빼면 재고 과대 산정)
  const ss = await C.stockSales(allParts.map((p) => p.code));
  if (isFail(ss)) return ss;
  const st = stockCalc(allParts, ss.data);
  d.stock = st.qty; d.sellable = st.cap; d.fields.it_stock_qty = st.qty; d.warn.push(...st.warn);
  if ((!missing.length && (d.fields.it_price === "" || d.fields.it_price !== d.fields.it_cust_price)) || !d.category || !d.brand || !d.fields.hs_code || !d.fields.hts_code) return { error: "SK_SOURCE", detail: d.warn.join(" ") };
  onPhase("썸네일 만들기");
  let thumb: T.ThumbResult;
  try {
    thumb = await T.compose(parts.map((p) => ({ url: p.sk.thumb, qty: p.qty })));
    if (thumb.margin < 18) d.warn.push("썸네일 여백이 20px보다 좁습니다(" + thumb.margin + "px).");
    if (thumb.cards) d.warn.push("배경이 있는 연출 사진은 누끼 없이 카드로 배치했습니다.");
  } catch (e) { return { error: "THUMB", detail: (e instanceof Error ? e.message : String(e)).slice(0, 80) }; }
  const nm = await C.name(cd); // 상품명은 CMS에 등록된 이름 그대로
  if (isFail(nm)) return nm;
  // 제1규칙: CMS 이름 우선 → 제2규칙: 용량·입수량이 없으면 구성품 정보로 보완 → 표기 규칙(ea→EA, Title Case)
  const sup = supplementName(nm.name, parts);
  if (sup.added) d.warn.push(`CMS 이름에 용량·입수량이 없어 구성품 정보로 덧붙였습니다: ${sup.name}`);
  const fname = formatName(sup.name);
  if (fname !== sup.name) d.warn.push(`상품명 표기 규칙을 적용했습니다: ${sup.name} → ${fname}`);
  if (!hasVolume(fname)) d.warn.push("상품명에 용량(ml·g·EA 등)이 없습니다." + (sup.reason ? ` (${sup.reason})` : "") + " CMS 상품명을 확인하세요.");
  d.fields.it_name = fname;
  if (dup.rows.length) d.warn.push("이미 있는 SKU라 실제 등록은 되지 않습니다.");
  const info: BundleResponse = {
    sku: cd, brand: d.brand, name: fname, weight: d.fields.s2_weight, measure: d.fields.s2_prod_measure, price: d.fields.it_price, cust: d.fields.it_cust_price,
    stock: d.stock, stockBy: st.by, sellable: d.sellable, category: d.category, warn: d.warn,
    desc: d.desc, parts: parts.map((p) => ({ code: p.code, qty: p.qty, weight: p.weight == null ? "" : String(p.weight) })),
    ...(missing.length ? { missing: missing.map((m) => m.code) } : {}),
  };
  if (missing.length) d.warn.push("구성품 누락 상태라 실제 등록은 막혀 있습니다(시험 입력만 가능). 어드민 화면에서 빈 항목을 채우고 직접 등록하세요.");
  onPhase(submit ? "스타일코리안 등록" : "스타일코리안 등록 화면에 입력");
  const r = await K.create(d, thumb.webp, submit);
  if (isFail(r)) return r;
  if (!submit) return { res: { ...info, ...r }, webp: thumb.webp };
  const chk = await K.find(cd); // 등록 여부는 목록 재검색으로만 판단
  const row0 = isFail(chk) ? undefined : chk.rows[0];
  if (isFail(chk) || chk.rows.length !== 1 || !row0) return { error: "SK_UNCONFIRMED" };
  return { res: { ...info, ...r, ...(row0.id ? { id: row0.id } : {}) }, webp: thumb.webp };
}

/** 번들 썸네일만 만들어 본다 (스타일코리안 등록 화면은 열지 않는다) */
export async function thumb(cd: string): Promise<T.ThumbResult | Fail> {
  const c = await C.cmps(cd);
  if (isFail(c)) return c;
  if (!c.rows.length) return { error: "CMPS_NONE" };
  const items: { url: string; qty: number }[] = [];
  for (const r of c.rows) {
    const code = String(r.prod_cd).trim();
    const qty = Number(r.qty);
    if (!(Number.isInteger(qty) && qty > 0)) return { error: "CMPS_QTY", detail: code };
    const sk = await K.read(code);
    if (isFail(sk)) return { ...sk, detail: code };
    items.push({ url: sk.thumb, qty });
  }
  try { return await T.compose(items); } catch (e) { return { error: "THUMB", detail: (e instanceof Error ? e.message : String(e)).slice(0, 80) }; }
}

/**
 * 번들 마진 계산 여러 건 (읽기 전용): 스타일코리안 가격·재고 + CMS 구성품 공급가·가용재고·최근 판매량.
 * 화면을 띄우지 않고 두 사이트의 API 를 직접 병렬 호출한다 (margin-api.ts). 한 번에 10건까지.
 */
export async function marginMany(input: string[]): Promise<{ rows: Record<string, MarginResponse | Fail> } | Fail> {
  const codes = [...new Set(input.map((c) => c.trim()).filter(Boolean))].slice(0, 10);
  const raw = await marginRaw(codes);
  if (isFail(raw)) return raw;
  const rows: Record<string, MarginResponse | Fail> = {};
  for (const cd of codes) {
    const cs = raw.comps[cd] ?? [];
    if (!cs.length) { rows[cd] = { error: "CMPS_NONE" }; continue; }
    const s = raw.sk[cd];
    if (!s) { rows[cd] = { error: "SK_NONE" }; continue; }
    if ("error" in s) { rows[cd] = { error: s.error, detail: cd }; continue; }
    const comps = cs.map((k) => {
      const i = raw.stock[k.code];
      return { code: k.code, name: k.name, qty: k.qty, ucost: i?.ucost || 0, skAvail: i?.skAvail ?? null, opoAvail: i?.opoAvail ?? null, sales14: raw.sales[k.code] ?? 0 };
    });
    // 적정재고: SK-WH 가용재고와 최근 14일 판매량 기준
    const ideal = stockCalc(comps.map((k) => ({ code: k.code, qty: k.qty })), Object.fromEntries(comps.map((k) => [k.code, { avail: k.skAvail || 0, salesRecent: k.sales14 }])));
    rows[cd] = {
      sku: cd, name: s.name, msrp: s.msrp, price: s.price, stock: s.stock, ideal: ideal.qty, idealBy: ideal.by,
      cost: sumCost(comps), costMissing: comps.filter((x) => !raw.stock[x.code]?.known).map((x) => x.code), comps, // 평균단가가 0원인 구성품(FOC)은 누락이 아니다
    };
  }
  return { rows };
}

/** 번들 마진 계산 1건 */
export async function margin(cd: string): Promise<MarginResponse | Fail> {
  const r = await marginMany([cd]);
  if (isFail(r)) return r;
  return r.rows[cd] ?? { error: "NOT_FOUND" };
}
