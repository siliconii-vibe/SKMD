import "server-only";
// CMS 조회 전용. 요청한 사용자의 저장 세션으로 서버가 직접 HTTP 요청한다(액션 카탈로그 actions/cms/*.yaml). 브라우저·Aside 를 쓰지 않는다.
// 화면 JS 가 꼭 필요한 상세 화면 읽기만 저장 세션을 넣은 헤드리스 Chrome 에서 실행한다.
import { z } from "zod";
import { isFail, type Fail } from "./aside";
import { runAction } from "./catalog/runner";
import { runHeadless } from "./catalog/headless";
import { env } from "./env";
import type { Ctx } from "./guard";
import type { CmpsResponse, CostsResponse, DetailResponse, ProductRow, ProductsResponse } from "@/shared/types";
import { sumCost } from "@/shared/rules/margin";

const SK_WH = "WH000045"; // SK-WH
const OPO_WH = "WH000028"; // 오포
const SALES_DAYS = 14;
const TTL = 5 * 60 * 1000;

const listResp = z.object({ data: z.array(z.record(z.string(), z.unknown())) });
const getList = z.object({ err: z.union([z.number(), z.string()]), data: z.array(z.record(z.string(), z.unknown())).optional() });
// IMS API 는 응답 키가 대문자로 온다(화면의 apiHelper 가 소문자로 바꿔 줄 뿐)
const imsResp = z.object({ ResultCode: z.string(), ResultMessage: z.string().optional(), Data: z.array(z.record(z.string(), z.unknown())).nullable().optional() });
const pool = async <T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> => {
  const out: R[] = new Array<R>(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k] as T); } }));
  return out;
};
const str = (v: unknown) => (v == null ? "" : String(v));
const lc = (v: unknown) => str(v).trim().toLowerCase();

async function call<T>(ctx: Ctx, id: string, params: Record<string, string | number | undefined>, schema: z.ZodType<T>): Promise<T | Fail> {
  const r = await runAction(ctx.key, id, params);
  if (isFail(r)) return r;
  const v = schema.safeParse(r);
  return v.success ? v.data : { error: "CMS_ERROR", detail: "응답 형식" };
}

// 화면 JS gfnGetFlagName("prod_gbn", …) 과 같은 표
const PROD_GBN: Record<string, string> = { SG: "단일상품", ST: "세트상품", PB: "PB기획상품", SP: "Sample", PR: "프로모션코드", CL: "부진재고" };
const FIELDS = ["prod_cd", "prod_nm", "prod_gbn", "mnuf_nm", "bar_code", "brand_nm", "line_nm", "class1_nm", "class2_nm", "price", "use_yn", "rgst_user"] as const;
const mapRow = (x: Record<string, unknown>): ProductRow => {
  const o = Object.fromEntries(FIELDS.map((k) => [k, str(x[k])])) as ProductRow;
  o.prod_gbn = PROD_GBN[str(x.prod_gbn)] || str(x.prod_gbn);
  return o;
};

// ── 세트상품 목록 ──
// CMS 목록 API는 한 번의 검색에 최대 1,001건까지만 돌려준다. 기본 조회: 세트상품 최근 1,000건 / 추가 불러오기: 기능구분1별로 나눠 검색(1,000건이 넘는 묶음은 상품코드 글자별로 다시 나눔)해서 합친다.
async function query(ctx: Ctx, extra: Record<string, string>): Promise<{ rows: ProductRow[]; capped: boolean } | Fail> {
  const rows: ProductRow[] = [];
  let capped = false;
  for (let p = 1; p <= 10; p++) {
    const r = await call(ctx, "cms.prod.list", { page: p, prod_gbn: "ST", ...extra }, listResp);
    if (isFail(r)) return r;
    const d0 = r.data[0];
    if (p === 1 && d0 && Number(d0.record_count) > 1000) capped = true;
    r.data.forEach((x) => rows.push(mapRow(x)));
    if (r.data.length < 100) break;
  }
  return { rows, capped };
}

const codeResp = z.object({ code: z.array(z.object({ gbn_cd: z.string(), cd: z.string(), cd_nm_kor: z.unknown() })) });
async function classCodes(ctx: Ctx): Promise<string[] | Fail> {
  const r = await call(ctx, "cms.code.all", {}, codeResp);
  return isFail(r) ? r : r.code.filter((c) => c.gbn_cd === "P003").map((c) => c.cd);
}

async function scanClass(ctx: Ctx, c: string): Promise<{ rows: ProductRow[]; capped: boolean } | Fail> {
  const seen = new Map<string, ProductRow>();
  let capped = false;
  const r = await query(ctx, { class1: c });
  if (isFail(r)) return r;
  r.rows.forEach((x) => seen.set(x.prod_cd, x));
  if (r.capped) {
    let sub = 0;
    const parts = await pool([..."0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"], 6, (ch) => query(ctx, { class1: c, prod_cd: ch }));
    for (const q of parts) {
      if (isFail(q)) return q;
      q.rows.forEach((x) => seen.set(x.prod_cd, x)); sub += q.rows.length; if (q.capped) capped = true;
    }
    if (sub < 1000) capped = true;
  }
  return { rows: [...seen.values()], capped };
}

async function scanFull(ctx: Ctx): Promise<{ rows: ProductRow[]; capped: boolean } | Fail> {
  const cls = await classCodes(ctx);
  if (isFail(cls)) return cls;
  const seen = new Map<string, ProductRow>();
  let capped = false;
  for (const r of await pool(cls, 3, (c) => scanClass(ctx, c))) {
    if (isFail(r)) return r;
    r.rows.forEach((x) => seen.set(x.prod_cd, x));
    capped = capped || r.capped;
  }
  return { rows: [...seen.values()], capped };
}

type Cache = { at: number; full: boolean; capped: boolean; rows: Map<string, ProductRow>; pending: Promise<Cache | Fail>; fullP?: Promise<{ rows: ProductRow[]; capped: boolean } | Fail> | null };
const caches = ((globalThis as unknown as { __bmListCache?: Map<string, Cache> }).__bmListCache ??= new Map<string, Cache>());

function base(ctx: Ctx, refresh: boolean): Cache {
  const cur = caches.get(ctx.key);
  if (refresh || !cur || Date.now() - cur.at > TTL) {
    const g = { at: Date.now(), full: false, capped: false, rows: new Map<string, ProductRow>() } as Cache;
    g.pending = query(ctx, {}).then((r) => {
      if (isFail(r)) { if (caches.get(ctx.key) === g) caches.delete(ctx.key); return r; }
      g.rows = new Map(r.rows.map((x) => [x.prod_cd, x]));
      g.capped = r.capped;
      return g;
    });
    caches.set(ctx.key, g);
    return g;
  }
  return cur;
}

/** 등록자는 쉼표로 여러 명 */
export async function list(ctx: Ctx, who: string, page: number, refresh: boolean, more: boolean): Promise<ProductsResponse | Fail> {
  const key = String(who || "").trim().toLowerCase();
  const names = key ? new Set(key.split(",").map((s) => s.trim()).filter(Boolean)) : null;
  const g = base(ctx, refresh);
  const r0 = await g.pending;
  if (isFail(r0)) return r0;
  if (more && !g.full) {
    g.fullP ??= scanFull(ctx).then((r) => {
      if (!isFail(r)) { r.rows.forEach((x) => { if (!g.rows.has(x.prod_cd)) g.rows.set(x.prod_cd, x); }); g.full = true; g.capped = r.capped; }
      g.fullP = null;
      return r;
    });
    const r = await g.fullP;
    if (r && isFail(r)) return r;
  }
  const all = [...g.rows.values()].filter((x) => !names || names.has(lc(x.rgst_user)));
  const size = env.maxItems;
  const pages = Math.max(1, Math.ceil(all.length / size));
  const pg = Math.min(Math.max(1, page | 0 || 1), pages);
  return { rows: all.slice((pg - 1) * size, pg * size), total: all.length, page: pg, pages, size, scanned: g.rows.size, full: g.full, capped: g.capped, canMore: !g.full && all.length < 10 };
}

/** CMS에 등록된 상품명 (상품코드가 정확히 일치하는 행) */
export async function name(ctx: Ctx, cd: string): Promise<{ name: string } | Fail> {
  const r = await call(ctx, "cms.prod.list", { page: 1, prod_cd: cd }, listResp);
  if (isFail(r)) return r;
  const m = r.data.filter((x) => lc(x.prod_cd) === cd.toLowerCase());
  const m0 = m[0];
  return m.length === 1 && m0 && str(m0.prod_nm).trim() ? { name: str(m0.prod_nm).trim() } : { error: "NOT_FOUND" };
}

const detailSchema = z.object({ sections: z.array(z.object({ title: z.string(), fields: z.array(z.tuple([z.string(), z.string()])) })) });
/** 상세: 화면 JS 가 채우는 선택·라디오 값이 필요해 저장 세션을 넣은 헤드리스 Chrome 에서 화면의 DOM 을 읽는다. */
export async function detail(ctx: Ctx, cd: string): Promise<DetailResponse | Fail> {
  const r = await runHeadless(ctx.key, "cms", env.cms + "/Code/ProdEdit?mode=MOD&key_val=" + encodeURIComponent(cd) + "&prod_cd=" + encodeURIComponent(cd), cd, (cd: string) => {
    const f = document.querySelector<HTMLFormElement>("form[name=frmMain]");
    const pick = (n: string) => {
      if (!f) return "";
      const a = [...f.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[name="' + n + '"]')];
      const radio = a.filter((e): e is HTMLInputElement => e instanceof HTMLInputElement && e.type === "radio");
      if (radio.length) { const c = radio.find((e) => e.checked); return c ? (c.parentElement?.textContent ?? "").trim() : ""; }
      const s = a.find((e): e is HTMLSelectElement => e instanceof HTMLSelectElement);
      if (s) return s.selectedIndex >= 0 ? (s.options[s.selectedIndex]?.text ?? "").trim() : "";
      const t = a.find((e) => e.type !== "hidden" && e.type !== "file") || a[0];
      return t ? t.value.trim() : "";
    };
    if (!f || pick("prod_cd").toLowerCase() !== cd.toLowerCase()) return { error: "NOT_FOUND" as const };
    const S: [string, Record<string, string>][] = [
      ["기본 분류", { cate: "카테고리", biz_gbn: "사업구분", prod_gbn: "상품구분", prod_cd: "상품코드", brand_nm: "브랜드", line_cd: "라인", class1: "기능구분1", class2: "기능구분2", class3: "기능구분3", bar_code: "바코드", use_yn: "사용여부", sku_status: "제품 상태" }],
      ["중량 · 포장 · 물류", { weight: "총 중량 (g)", price: "소비자가격 (Won)", prod_measure: "부피중량", inbox_cnt: "in Box", outbox_cnt: "Out Box", width: "가로(mm)", length: "세로(mm)", height: "높이(mm)", moq: "MOQ", exp_period: "만료일자 (제조일 기준 개월)" }],
      ["상품 정보", { mprod_cd: "제조사 상품코드", mprod_nm: "제조사 상품명", capa: "용량", hosu: "호수", color: "색상", skin_type: "스킨타입", details_des: "Detailed des." }],
      ["통관 · 메모", { entry_nm: "미국통관 상품명", cpnp_no: "CPNP", scpn_no: "SCPN", remk: "비고" }],
    ];
    return { sections: S.map(([title, m]) => ({ title, fields: Object.entries(m).map(([k, l]): [string, string] => [l, k === "cate" ? (document.querySelector("#cateValue") || { textContent: "" }).textContent || "" : pick(k)]) })) };
  });
  if (isFail(r)) return r;
  if ("error" in r) return { error: "NOT_FOUND" };
  const v = detailSchema.safeParse(r);
  return v.success ? v.data : { error: "CMS_ERROR", detail: "응답 형식" };
}

const CMPS_KEYS = ["prod_cd", "prod_nm", "qty", "mnuf_nm", "brand_nm", "line_nm", "class1_nm", "class2_nm", "weight", "price"] as const;
export async function cmps(ctx: Ctx, cd: string): Promise<CmpsResponse | Fail> {
  const j = await call(ctx, "cms.prod.cmps", { prod_cd: cd }, getList);
  if (isFail(j)) return j;
  if (j.err != 0) return { error: "CMS_ERROR" };
  return { rows: (j.data ?? []).map((x) => Object.fromEntries(CMPS_KEYS.map((k) => [k, str(x[k])])) as CmpsResponse["rows"][number]) };
}

// ── 번들 재고 산정용 데이터: SK-WH(WH000045) 가용재고 + 최근 14일 온라인 판매수량 ──
// 가용재고 = 재고 리포트의 avail_qty (재고 − 홀드), 판매수량 = 매출순서-상품의 qtot (온라인, 취소 포함)
const ymd = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

async function stockRows(ctx: Ctx, code: string, wh: string): Promise<Record<string, unknown>[] | Fail> {
  const r = await call(ctx, "cms.ims.stock", { prod_cd: code, whouse_cd: wh }, imsResp);
  if (isFail(r)) return r;
  if (r.ResultCode !== "0000") return { error: "CMS_ERROR", detail: r.ResultMessage ?? "" };
  return (r.Data ?? []).filter((x) => lc(x.prod_cd) === code.toLowerCase());
}

/** 최근 SALES_DAYS일 온라인 판매수량(SK-WH, 취소 포함) */
export async function salesRecent(ctx: Ctx, list: string[]): Promise<{ out: Record<string, number> } | Fail> {
  const now = new Date();
  const res = await pool(list, 4, async (c) => {
    const r = await call(ctx, "cms.ims.sales-seq-prod", { sdt: ymd(new Date(now.getTime() - SALES_DAYS * 864e5)), edt: ymd(now), whouse_cd: SK_WH, prod_cd: c }, imsResp);
    if (isFail(r)) return r;
    if (r.ResultCode !== "0000") return { error: "CMS_ERROR" as const, detail: r.ResultMessage ?? "" };
    return { c, n: (r.Data ?? []).filter((x) => lc(x.prod_cd) === c.toLowerCase()).reduce((s, x) => s + (Number(x.qtot) || 0), 0) };
  });
  const out: Record<string, number> = {};
  for (const r of res) { if ("error" in r) return r; out[r.c] = r.n; }
  return { out };
}

/** 번들 재고 산정용: 구성품별 SK-WH 가용재고 + 최근 14일 판매수량 */
export async function stockSales(ctx: Ctx, codes: string[]): Promise<{ data: Record<string, { avail: number; salesRecent: number }> } | Fail> {
  const list = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))];
  const av = await pool(list, 4, async (c) => { const r = await stockRows(ctx, c, SK_WH); return isFail(r) ? r : { c, n: r.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0) }; });
  const avail: Record<string, number> = {};
  for (const r of av) { if ("error" in r) return r; avail[r.c] = r.n; }
  const sales = await salesRecent(ctx, list);
  if (isFail(sales)) return sales;
  return { data: Object.fromEntries(list.map((c) => [c, { avail: avail[c] ?? 0, salesRecent: sales.out[c] ?? 0 }])) };
}

// ── 번들 마진 계산용: 구성품별 공급가(평균단가)·SK-WH 가용재고·오포 가용재고 ──
// 공급가 = 전 창고 평균단가(stock_ucost, KRW). 가용재고 = 재고 − 홀드(avail_qty)
export async function compInfo(ctx: Ctx, codes: string[]): Promise<{ data: Record<string, { ucost: number; skAvail: number; opoAvail: number }> } | Fail> {
  const list = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))];
  const sum = (rows: Record<string, unknown>[]) => rows.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
  const res = await pool(list, 3, async (c) => {
    const all = await stockRows(ctx, c, ""); if (isFail(all)) return all;
    const sk = await stockRows(ctx, c, SK_WH); if (isFail(sk)) return sk;
    const opo = await stockRows(ctx, c, OPO_WH); if (isFail(opo)) return opo;
    const a0 = all[0];
    return { c, v: { ucost: a0 ? Number(a0.stock_ucost) || 0 : 0, skAvail: sum(sk), opoAvail: sum(opo) } };
  });
  const data: Record<string, { ucost: number; skAvail: number; opoAvail: number }> = {};
  for (const r of res) { if ("error" in r) return r; data[r.c] = r.v; }
  return { data };
}

/** CMS의 세트상품 코드 전체(소문자). 처음에는 기능구분별로 나눠 CMS를 훑고, 이후 5분간 보관한다. */
export async function setCodeSet(ctx: Ctx): Promise<{ set: Set<string>; capped: boolean } | Fail> {
  const r = await list(ctx, "", 1, false, true);
  if (isFail(r)) return r;
  const g = caches.get(ctx.key);
  if (!g) return { error: "BROWSER" };
  return { set: new Set([...g.rows.keys()].map((c) => c.toLowerCase())), capped: g.capped };
}

/** 주어진 상품코드들 중 CMS 상품구분이 세트상품인 코드 (코드가 정확히 일치하는 행만 본다). 소량(수백 건 이하)에 쓴다. */
export async function setFlags(ctx: Ctx, codes: string[]): Promise<{ set: string[] } | Fail> {
  const uniq = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))].slice(0, 600);
  const res = await pool(uniq, 5, async (cd) => {
    const r = await call(ctx, "cms.prod.list", { page: 1, prod_cd: cd }, listResp);
    if (isFail(r)) return r;
    const m = r.data.find((x) => lc(x.prod_cd) === cd.toLowerCase());
    return { cd, set: !!m && (PROD_GBN[str(m.prod_gbn)] || str(m.prod_gbn)) === "세트상품" };
  });
  const set: string[] = [];
  for (const r of res) { if ("error" in r) return r; if (r.set) set.push(r.cd.toLowerCase()); }
  return { set };
}

/** 공급가만 빠르게: 여러 세트코드의 구성품과 평균단가를 한 번에 읽는다 (재고·판매량은 읽지 않는다). 한 번에 40건까지. */
export async function costsBatch(ctx: Ctx, codes: string[]): Promise<CostsResponse | Fail> {
  const list = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))].slice(0, 40);
  const comps = await pool(list, 4, async (cd) => {
    const j = await call(ctx, "cms.prod.cmps", { prod_cd: cd }, getList);
    if (isFail(j)) return j;
    if (j.err != 0) return { error: "CMS_ERROR" as const };
    return { cd, items: (j.data ?? []).map((x) => ({ code: str(x.prod_cd).trim(), name: str(x.prod_nm), qty: Number(x.qty) || 0 })) };
  });
  const out: Record<string, { code: string; name: string; qty: number }[]> = {};
  for (const r of comps) { if ("error" in r) return r; out[r.cd] = r.items; }
  const codesAll = [...new Set(Object.values(out).flat().map((x) => x.code))];
  const costs = await pool(codesAll, 4, async (c) => { const r = await stockRows(ctx, c, ""); if (isFail(r)) return r; const r0 = r[0]; return { c, v: r0 ? Number(r0.stock_ucost) || 0 : 0 }; });
  const cost: Record<string, number> = {};
  for (const r of costs) { if ("error" in r) return r; cost[r.c] = r.v; }
  const rows: CostsResponse["rows"] = {};
  for (const cd of list) {
    const cs = (out[cd] ?? []).map((x) => ({ ...x, ucost: cost[x.code] ?? 0 }));
    rows[cd] = { cost: sumCost(cs), costMissing: cs.filter((x) => !x.ucost).map((x) => x.code), comps: cs, none: !cs.length };
  }
  return { rows };
}
