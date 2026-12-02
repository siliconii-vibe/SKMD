// 상품명 표기 규칙 (기존 bundle.js 에서 그대로 옮김 — 동작을 바꾸지 않는다)
import type { BundlePart } from "../types";

const ACRONYMS = new Set(["pdrn", "spf", "pa", "uv", "aha", "bha", "pha", "cc", "bb", "dna", "rna", "egf", "ha", "sos", "lha", "vc", "led", "diy"]);
const SMALL = new Set(["a", "an", "and", "or", "of", "the", "in", "on", "for", "with", "to", "by", "at"]);

/**
 * ea → EA(항상 대문자), 그 외는 Title Case. 이미 대문자인 고유명사(PDRN·브랜드 등)와 알려진 약어는 대문자 유지.
 * 숫자 바로 뒤 단위·수량어(ml, g, colors, pads…)와 "(mini)"는 소문자 그대로 둔다. 한글 등은 건드리지 않는다.
 */
export function formatName(raw: string): string {
  const s = String(raw).replace(/\s+/g, " ").trim();
  const letters = s.replace(/[^A-Za-z]/g, "");
  const allCaps = letters.length > 0 && letters === letters.toUpperCase();
  let first = true;
  let afterNum = false;
  let inBracketBrand = false;
  let lastSep = "";
  return s.replace(/[A-Za-z0-9]+(?:'[A-Za-z]+)?|\[|\]|[^A-Za-z0-9[\]]+/g, (t) => {
    if (t === "[") { inBracketBrand = true; return t; }
    if (t === "]") { inBracketBrand = false; first = false; return t; }
    if (!/^[A-Za-z0-9]/.test(t)) { if (!/^\s+$/.test(t)) afterNum = false; lastSep = t; return t; } // 공백만 있는 구분자는 "숫자 뒤" 상태를 유지
    const lower = t.toLowerCase();
    // 괄호 안 수량("(10 colors)", "(12 pads)")에서만 숫자 뒤 단어를 소문자로 둔다. "345 Relief Cream"의 345는 제품 번호
    const prevNum = afterNum;
    afterNum = /^\d+(\.\d+)?$/.test(t) && /\($/.test(lastSep);
    lastSep = "";
    if (/^\d/.test(t)) { // 50ml, 2ea, 12ea 같이 숫자로 시작하는 토큰: ea만 EA로
      const m = /^(\d+(?:\.\d+)?)([A-Za-z]+)$/.exec(t);
      first = false;
      if (m) afterNum = false; // 순수 숫자("10")는 뒤따르는 수량어(colors)를 위해 상태 유지
      return m ? (m[1] ?? "") + ((m[2] ?? "").toLowerCase() === "ea" ? "EA" : allCaps ? (m[2] ?? "").toLowerCase() : (m[2] ?? "")) : t;
    }
    if (lower === "ea") { first = false; return "EA"; }
    if (prevNum) { first = false; return t.toLowerCase() === t ? t : lower; } // 숫자 뒤 수량어는 소문자 (colors, pads, pcs)
    if (lower === "mini" && !first) return t;
    const wasFirst = first;
    first = false;
    if (ACRONYMS.has(lower)) return t.toUpperCase();
    if (inBracketBrand) return t;
    if (!allCaps && /^[A-Z]{2,}$/.test(t)) return t; // 이미 대문자인 고유명사 유지
    if (!allCaps && /[a-z]/.test(t) && /[A-Z]/.test(t.slice(1))) return t; // McDonald·iPhone 같은 혼합 표기 유지
    if (!wasFirst && SMALL.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

/** 용량(ml·g·oz·ea 등)이 이름에 있는지 */
export function hasVolume(n: string): boolean {
  return /\d\s*(ml|g|oz|l|ea|pads?|pcs|sheets?)\b/i.test(n);
}

const TYPES = ["serum", "ampoule", "cream", "toner", "essence", "lotion", "emulsion", "cleanser", "cleansing", "mask", "pad", "patch", "sunscreen", "gel", "mist", "oil", "balm", "shampoo", "conditioner", "treatment", "foam", "scrub", "peeling"];

function typeOf(n: string): string {
  const s = n.toLowerCase();
  let best: { t: string; i: number } | null = null;
  for (const t of TYPES) {
    const m = new RegExp("\\b" + t + "s?\\b").exec(s);
    if (m && (!best || m.index < best.i)) best = { t, i: m.index };
  }
  if (!best) return "";
  return best.t === "cleansing" ? "Cleanser" : best.t.charAt(0).toUpperCase() + best.t.slice(1);
}
function volOf(n: string): string {
  const m = /(\d+(?:\.\d+)?)\s*(ml|g|oz|l)\b/i.exec(n);
  return m ? (m[1] ?? "") + (m[2] ?? "").toLowerCase() : "";
}
function countOf(n: string): number {
  const m = /(\d+)\s*(ea|pcs|sheets?|pads?|patch(?:es)?|매)/i.exec(n);
  return m ? Number(m[1]) : 0;
}

export type SupplementResult = { name: string; added: boolean; reason?: string };

/**
 * 제2규칙: CMS 이름(제1규칙)에 용량·입수량이 없을 때만 구성품 정보로 괄호를 덧붙인다. 구성품 용량을 다 찾지 못하면 아무것도 붙이지 않는다.
 * 같은 종류(또는 종류를 모르면) → "(50ml+50ml)", 종류가 서로 다르면 → "(Serum 50ml + Serum 50ml + Cream 30ml)",
 * 마스크/패드류 → 구성품별 입수량 "(4EA+4EA+4EA)" (합산하지 않고, 같은 구성품이 2개면 "5EA+5EA"처럼 반복)
 */
export function supplementName(name: string, parts: Pick<BundlePart, "qty" | "sk">[] | { qty: number; sk: { it_name?: string } }[]): SupplementResult {
  if (hasVolume(name)) return { name, added: false };
  const inf = parts.map((p) => {
    const n = p.sk.it_name || "";
    return { qty: p.qty, vol: volOf(n), type: typeOf(n), cnt: countOf(n) };
  });
  const sheet = inf.every((i) => i.cnt > 0 && (/^(Mask|Pad|Patch)$/.test(i.type) || !i.vol)); // 마스크·패드류, 또는 용량(ml·g) 없이 EA 단위만 있는 구성품
  if (sheet) return { name: `${name} (${inf.flatMap((i) => Array<string>(i.qty).fill(`${i.cnt}EA`)).join("+")})`, added: true }; // 구성품 기준: 4EA+4EA+4EA
  if (inf.some((i) => !i.vol && !i.cnt)) return { name, added: false, reason: "구성품에서 용량을 찾지 못했습니다" };
  // 용량(ml·g)과 EA가 섞이면 종류를 붙인다: (Toner 100ml + Mask 4EA). EA 구성품은 개수만큼 반복(Mask 4EA + Mask 4EA)
  const mixed = inf.some((i) => !i.vol);
  const labeled = mixed || (inf.every((i) => i.type) && new Set(inf.map((i) => i.type)).size > 1);
  const lab = (i: { type: string }) => (labeled && i.type ? i.type + " " : "");
  const items = inf.flatMap((i) => Array<string>(i.qty).fill(lab(i) + (i.vol || i.cnt + "EA"))); // 같은 구성품이 여러 개면 개수만큼 반복: (200ml+200ml)
  return { name: `${name} (${items.join(labeled ? " + " : "+")})`, added: true };
}
