import "server-only";
// CMS 조회 전용 (기존 cms.js 이식). 사용자 본인의 CMS 로그인 세션(그 사용자의 Aside 공간)으로만 읽는다.
import { z } from "zod";
import { runInTab, isFail, type Fail } from "./aside";
import { env } from "./env";
import type { Ctx } from "./guard";
import type { CmpsResponse, CostsResponse, DetailResponse, ProductRow, ProductsResponse } from "@/shared/types";
import { sumCost } from "@/shared/rules/margin";
import { cmsGetJson } from "./http-session";

const SK_WH = "WH000045"; // SK-WH
const OPO_WH = "WH000028"; // 오포
const SALES_DAYS = 14;
const TTL = 5 * 60 * 1000;

/** CMS 페이지를 열고 H.page(A.arg)를 페이지 안에서 실행한다. 페이지 함수는 자기 완결형이어야 한다. */
function run<A, R>(ctx: Ctx, url: string, page: (arg: A) => unknown, arg: A, schema: z.ZodType<R>, title: string): Promise<R | Fail> {
  return runInTab<{ url: string; arg: A }, R, { page: typeof page }>({
    space: ctx.space, url: "about:blank", args: { url, arg }, helpers: { page }, schema, title,
    job: async (t, A, H) => {
      const e = await cmsOpen(t, A.url);
      if (e) return { error: e };
      return (await t.evaluate(H.page, A.arg)) as R; // 페이지가 돌려준 값은 runInTab 이 zod 로 검증한다
    },
  });
}

const rowSchema = z.object({
  prod_cd: z.string(), prod_nm: z.string(), prod_gbn: z.string(), mnuf_nm: z.string(), bar_code: z.string(), brand_nm: z.string(),
  line_nm: z.string(), class1_nm: z.string(), class2_nm: z.string(), price: z.string(), use_yn: z.string(), rgst_user: z.string(),
});
const scanSchema = z.object({ rows: z.array(rowSchema), capped: z.boolean() });
type ScanArgs = { mode: "base" } | { mode: "class"; c: string };

// ── 세트상품 목록 ──
// CMS 목록 API는 한 번의 검색에 최대 1,001건까지만 돌려준다. 등록자 검색 조건은 없고 상품구분(prod_gbn=ST)·기능구분1(class1)·상품코드(prod_cd) 조건은 서버에서 걸러진다.
// 기본 조회: 세트상품 최근 1,000건 / 추가 불러오기: 기능구분1별로 나눠 검색(1,000건이 넘는 묶음은 상품코드 글자별로 다시 나눔)해서 합친다.
const scan = (ctx: Ctx, a: ScanArgs) => run(ctx, env.cms + "/Code/ProdList", async (A: ScanArgs) => {
  const FIELDS = ["prod_cd", "prod_nm", "prod_gbn", "mnuf_nm", "bar_code", "brand_nm", "line_nm", "class1_nm", "class2_nm", "price", "use_yn", "rgst_user"];
  const call = (o: object) => jQuery.ajax({ url: "/ProdProcess/List", type: "GET", dataType: "json", contentType: "Application/json",
    data: Object.assign({ mode: "R00", key_val: "", block_gbn: "F", block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: "", curr_lang: "KOR", prod_gbn: "ST" }, o) });
  const map = (x: PageRow) => { const o: Record<string, string> = {}; FIELDS.forEach((k) => { o[k] = x[k] == null ? "" : String(x[k]); }); o.prod_gbn = gfnGetFlagName("prod_gbn", x.prod_gbn) || String(x.prod_gbn); return o; };
  const query = async (extra: object) => {
    const rows: Record<string, string>[] = []; let capped = false;
    for (let p = 1; p <= 10; p++) {
      const d = ((await call(Object.assign({ curr_page: p }, extra))).data) || [];
      const d0 = d[0];
      if (p === 1 && d0 && Number(d0.record_count) > 1000) capped = true;
      d.forEach((x) => rows.push(map(x)));
      if (d.length < 100) break;
    }
    return { rows, capped };
  };
  if (A.mode === "base") { const r = await query({}); return { rows: r.rows, capped: r.capped, queries: 1 }; }
  const seen = new Map<string, Record<string, string>>(); let capped = false, queries = 0;
  const add = (rows: Record<string, string>[]) => rows.forEach((x) => seen.set(x.prod_cd as string, x));
  const r = await query({ class1: A.c }); queries++; add(r.rows);
  if (r.capped) {
    let sub = 0;
    for (const ch of "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ") { const q = await query({ class1: A.c, prod_cd: ch }); queries++; add(q.rows); sub += q.rows.length; if (q.capped) capped = true; }
    if (sub < 1000) capped = true;
  }
  return { rows: [...seen.values()], capped, queries };
}, a, scanSchema, "CMS 세트상품 목록");

const clsSchema = z.object({ cls: z.array(z.string()) });
async function scanFull(ctx: Ctx): Promise<{ rows: ProductRow[]; capped: boolean } | Fail> {
  const cls = await run(ctx, env.cms + "/Code/ProdList", () => ({ cls: [...document.querySelectorAll<HTMLOptionElement>('select[name="class1"] option')].map((o) => o.value).filter(Boolean) }), null, clsSchema, "CMS 기능구분");
  if (isFail(cls)) return cls;
  const seen = new Map<string, ProductRow>();
  let capped = false;
  for (const c of cls.cls) { // 기능구분1 하나씩 따로 실행 (한 번에 다 돌리면 Aside 실행 제한 120초를 넘는다)
    const r = await scan(ctx, { mode: "class", c });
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
    g.pending = scan(ctx, { mode: "base" }).then((r) => {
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
  const all = [...g.rows.values()].filter((x) => !names || names.has(String(x.rgst_user || "").trim().toLowerCase()));
  const size = env.maxItems;
  const pages = Math.max(1, Math.ceil(all.length / size));
  const pg = Math.min(Math.max(1, page | 0 || 1), pages);
  return { rows: all.slice((pg - 1) * size, pg * size), total: all.length, page: pg, pages, size, scanned: g.rows.size, full: g.full, capped: g.capped, canMore: !g.full && all.length < 10 };
}

const nameSchema = z.object({ name: z.string() });
/** CMS에 등록된 상품명 (상품코드가 정확히 일치하는 행) */
export async function name(ctx: Ctx, cd: string): Promise<{ name: string } | Fail> {
  const j = rawList.safeParse(await cmsGetJson(ctx.slot, "name", "/ProdProcess/List", { mode: "R00", key_val: "", block_gbn: "F", block_pages: "10", page_rows: "100", curr_block: "1", curr_page: "1", base_key: "", curr_lang: "KOR", prod_cd: cd }));
  if (j.success) {
    const m = (j.data.data ?? []).filter((x) => String(x.prod_cd ?? "").trim().toLowerCase() === cd.toLowerCase());
    const m0 = m[0];
    return m.length === 1 && m0 && String(m0.prod_nm ?? "").trim() ? { name: String(m0.prod_nm).trim() } : { error: "NOT_FOUND" };
  }
  return namePage(ctx, cd);
}
function namePage(ctx: Ctx, cd: string): Promise<{ name: string } | Fail> {
  return run(ctx, env.cms + "/Code/ProdList", async (cd: string): Promise<{ name: string } | { error: "NOT_FOUND" }> => {
    const r = await jQuery.ajax({ url: "/ProdProcess/List", type: "GET", dataType: "json", contentType: "Application/json",
      data: { mode: "R00", key_val: "", block_gbn: "F", block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: "", curr_lang: "KOR", prod_cd: cd } });
    const m = ((r && r.data) || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === cd.toLowerCase());
    const m0 = m[0];
    return m.length === 1 && m0 && String(m0.prod_nm || "").trim() ? { name: String(m0.prod_nm).trim() } : { error: "NOT_FOUND" };
  }, cd, nameSchema, "CMS 상품명");
}

const detailSchema = z.object({ sections: z.array(z.object({ title: z.string(), fields: z.array(z.tuple([z.string(), z.string()])) })) });
export function detail(ctx: Ctx, cd: string): Promise<DetailResponse | Fail> {
  return run(ctx, env.cms + "/Code/ProdEdit?mode=MOD&key_val=" + encodeURIComponent(cd) + "&prod_cd=" + encodeURIComponent(cd), (cd: string) => {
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
  }, cd, detailSchema, "CMS 상세");
}

const cmpsSchema = z.object({ rows: z.array(z.object({
  prod_cd: z.string(), prod_nm: z.string(), qty: z.string(), mnuf_nm: z.string(), brand_nm: z.string(), line_nm: z.string(), class1_nm: z.string(), class2_nm: z.string(), weight: z.string(), price: z.string(),
})) });
const rawList = z.object({ err: z.union([z.number(), z.string()]), data: z.array(z.record(z.string(), z.unknown())).optional() });
const CMPS_KEYS = ["prod_cd", "prod_nm", "qty", "mnuf_nm", "brand_nm", "line_nm", "class1_nm", "class2_nm", "weight", "price"];

/** 저장한 세션으로 서버가 직접 읽는다(브라우저 없이). 안 되면 아래 Aside 페이지 방식으로 대체한다. */
async function cmpsHttp(ctx: Ctx, cd: string): Promise<CmpsResponse | Fail | null> {
  const j = rawList.safeParse(await cmsGetJson(ctx.slot, "cmps", "/Sys/GetList", { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd }));
  if (!j.success) return null;
  if (j.data.err != 0) return { error: "CMS_ERROR" };
  const rows = (j.data.data ?? []).map((x) => Object.fromEntries(CMPS_KEYS.map((k) => [k, x[k] == null ? "" : String(x[k])])));
  const v = cmpsSchema.safeParse({ rows });
  return v.success ? v.data : null;
}

export async function cmps(ctx: Ctx, cd: string): Promise<CmpsResponse | Fail> {
  const h = await cmpsHttp(ctx, cd);
  if (h) return h;
  return cmpsPage(ctx, cd);
}
function cmpsPage(ctx: Ctx, cd: string): Promise<CmpsResponse | Fail> {
  return run(ctx, env.cms + "/Code/ProdCmps?prod_cd=" + encodeURIComponent(cd), async (cd: string): Promise<{ rows: Record<string, string>[] } | { error: "CMS_ERROR" }> => {
    const r = await jQuery.ajax({ url: "/Sys/GetList", type: "GET", dataType: "json", contentType: "Application/json", data: { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd } });
    if (!r || r.err != 0) return { error: "CMS_ERROR" };
    return { rows: (r.data || []).map((x) => { const o: Record<string, string> = {}; ["prod_cd", "prod_nm", "qty", "mnuf_nm", "brand_nm", "line_nm", "class1_nm", "class2_nm", "weight", "price"].forEach((k) => { o[k] = x[k] == null ? "" : String(x[k]); }); return o; }) };
  }, cd, cmpsSchema, "CMS 상품구성");
}

// ── 번들 재고 산정용 데이터: SK-WH(WH000045) 가용재고 + 최근 14일 온라인 판매수량 ──
// 가용재고 = 재고 리포트(/ImsReport/Stock)의 avail_qty (재고 − 홀드), 판매수량 = 매출순서-상품(/ImsReport/SaleSeqProd)의 qtot (온라인, 취소 포함)
const outSchema = z.object({ out: z.record(z.string(), z.number()) });
/** 최근 SALES_DAYS일 온라인 판매수량(SK-WH, 취소 포함) */
export function salesRecent(ctx: Ctx, list: string[]): Promise<{ out: Record<string, number> } | Fail> {
  return run(ctx, env.cms + "/ImsReport/SaleSeqProd", async (a: { codes: string[]; wh: string; days: number }): Promise<{ out: Record<string, number> } | { error: "CMS_ERROR"; detail?: string }> => {
    await new Promise((r) => setTimeout(r, 1500));
    const f = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const now = new Date();
    const base = getRequestParam("frmMain");
    Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: a.wh, onoff_gbn: "O", sdt: f(new Date(now.getTime() - a.days * 864e5)), edt: f(now) });
    const out: Record<string, number> = {};
    for (const c of a.codes) {
      apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/sales/seq-prod", data: Object.assign({}, base, { prod_cd: c }) });
      const r = await apiHelper.sendGet();
      if (r.resultCode !== "0000") return { error: "CMS_ERROR", detail: String(r.resultMessage ?? "") };
      const m = (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === c.toLowerCase());
      out[c] = m.reduce((s, x) => s + (Number(x.qtot) || 0), 0);
    }
    return { out };
  }, { codes: list, wh: SK_WH, days: SALES_DAYS }, outSchema, "CMS 판매수량");
}

/** 번들 재고 산정용: 구성품별 SK-WH 가용재고 + 최근 14일 판매수량 */
export async function stockSales(ctx: Ctx, codes: string[]): Promise<{ data: Record<string, { avail: number; salesRecent: number }> } | Fail> {
  const list = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))];
  const avail = await run(ctx, env.cms + "/ImsReport/Stock", async (a: { codes: string[]; wh: string }): Promise<{ out: Record<string, number> } | { error: "CMS_ERROR"; detail?: string }> => {
    await new Promise((r) => setTimeout(r, 1500));
    const base = getRequestParam("frmMain");
    Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: a.wh, sdt: "", edt: "", qty: "0" });
    const out: Record<string, number> = {};
    for (const c of a.codes) {
      apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/stock/stocks", data: Object.assign({}, base, { prod_cd: c }) });
      const r = await apiHelper.sendGet();
      if (r.resultCode !== "0000") return { error: "CMS_ERROR", detail: String(r.resultMessage ?? "") };
      const m = (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === c.toLowerCase());
      out[c] = m.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
    }
    return { out };
  }, { codes: list, wh: SK_WH }, outSchema, "CMS 가용재고");
  if (isFail(avail)) return avail;
  const sales = await salesRecent(ctx, list);
  if (isFail(sales)) return sales;
  return { data: Object.fromEntries(list.map((c) => [c, { avail: avail.out[c] ?? 0, salesRecent: sales.out[c] ?? 0 }])) };
}

// ── 번들 마진 계산용: 구성품별 공급가(평균단가)·SK-WH 가용재고·오포 가용재고 (CMS 재고 리포트 /ImsReport/Stock) ──
// 공급가 = 전 창고 평균단가(stock_ucost, KRW) — 마진 시트의 '입력.재고' 평균 단가와 같은 값. 가용재고 = 재고 − 홀드(avail_qty)
const infoSchema = z.object({ data: z.record(z.string(), z.object({ ucost: z.number(), skAvail: z.number(), opoAvail: z.number() })) });
export function compInfo(ctx: Ctx, codes: string[]): Promise<{ data: Record<string, { ucost: number; skAvail: number; opoAvail: number }> } | Fail> {
  return run(ctx, env.cms + "/ImsReport/Stock", async (a: { codes: string[]; sk: string; opo: string }): Promise<{ data: Record<string, { ucost: number; skAvail: number; opoAvail: number }> } | { error: "CMS_ERROR"; detail?: string }> => {
    await new Promise((r) => setTimeout(r, 1500));
    const base = getRequestParam("frmMain");
    Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", sdt: "", edt: "", qty: "0", biz_curr: "1", xrate: "1" });
    const get = async (code: string, wh: string) => {
      apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/stock/stocks", data: Object.assign({}, base, { prod_cd: code, whouse_cd: wh }) });
      const r = await apiHelper.sendGet();
      if (r.resultCode !== "0000") throw new Error(String(r.resultMessage || "CMS"));
      return (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === code.toLowerCase());
    };
    const sum = (rows: PageRow[]) => rows.reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
    const out: Record<string, { ucost: number; skAvail: number; opoAvail: number }> = {};
    try {
      for (const c of a.codes) {
        const all = await get(c, ""), sk = await get(c, a.sk), opo = await get(c, a.opo);
        const a0 = all[0];
        out[c] = { ucost: a0 ? Number(a0.stock_ucost) || 0 : 0, skAvail: sum(sk), opoAvail: sum(opo) };
      }
    } catch (e) { return { error: "CMS_ERROR", detail: String((e as Error).message).slice(0, 80) }; }
    return { data: out };
  }, { codes: [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))], sk: SK_WH, opo: OPO_WH }, infoSchema, "CMS 평균단가·재고");
}

/** CMS의 세트상품 코드 전체(소문자). 처음에는 기능구분별로 나눠 CMS를 훑어서 2분 남짓 걸리고, 이후 5분간 보관한다. */
export async function setCodeSet(ctx: Ctx): Promise<{ set: Set<string>; capped: boolean } | Fail> {
  const r = await list(ctx, "", 1, false, true);
  if (isFail(r)) return r;
  const g = caches.get(ctx.key);
  if (!g) return { error: "BROWSER" };
  return { set: new Set([...g.rows.keys()].map((c) => c.toLowerCase())), capped: g.capped };
}

const chunks = <T,>(a: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const flagSchema = z.object({ set: z.array(z.string()) });

/** 주어진 상품코드들 중 CMS 상품구분이 세트상품인 코드 (코드가 정확히 일치하는 행만 본다). 소량(수백 건 이하)에 쓴다. */
export async function setFlags(ctx: Ctx, codes: string[]): Promise<{ set: string[] } | Fail> {
  const set: string[] = [];
  const uniq = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))].slice(0, 600);
  for (const part of chunks(uniq, 80)) {
    const r = await run(ctx, env.cms + "/Code/ProdList", async (list: string[]) => {
      const set: string[] = [];
      for (const cd of list) {
        const r = await jQuery.ajax({ url: "/ProdProcess/List", type: "GET", dataType: "json", contentType: "Application/json", data: { mode: "R00", key_val: "", block_gbn: "F", block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: "", curr_lang: "KOR", prod_cd: cd } });
        const m = ((r && r.data) || []).find((x) => String(x.prod_cd || "").trim().toLowerCase() === cd.toLowerCase());
        if (m && (gfnGetFlagName("prod_gbn", m.prod_gbn) || String(m.prod_gbn)) === "세트상품") set.push(cd.toLowerCase());
      }
      return { set };
    }, part, flagSchema, "CMS 세트상품 확인");
    if (isFail(r)) return r;
    set.push(...r.set);
  }
  return { set };
}

const compsOutSchema = z.object({ out: z.record(z.string(), z.array(z.object({ code: z.string(), name: z.string(), qty: z.number() }))) });
const costSchema = z.object({ cost: z.record(z.string(), z.number()) });

/** 공급가만 빠르게: 여러 세트코드의 구성품과 평균단가를 한 번에 읽는다 (재고·판매량은 읽지 않는다). 한 번에 40건까지. */
async function compsHttp(ctx: Ctx, list: string[]): Promise<{ out: Record<string, { code: string; name: string; qty: number }[]> } | null> {
  const out: Record<string, { code: string; name: string; qty: number }[]> = {};
  for (const cd of list) {
    const j = rawList.safeParse(await cmsGetJson(ctx.slot, "costs", "/Sys/GetList", { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd }));
    if (!j.success || j.data.err != 0) return null;
    out[cd] = (j.data.data ?? []).map((x) => ({ code: String(x.prod_cd ?? "").trim(), name: String(x.prod_nm ?? ""), qty: Number(x.qty) || 0 }));
  }
  return { out };
}

export async function costsBatch(ctx: Ctx, codes: string[]): Promise<CostsResponse | Fail> {
  const list = [...new Set(codes.map((c) => String(c).trim()).filter(Boolean))].slice(0, 40);
  const viaHttp = await compsHttp(ctx, list);
  const a = viaHttp ?? await run(ctx, env.cms + "/Code/ProdList", async (list: string[]): Promise<{ out: Record<string, { code: string; name: string; qty: number }[]> } | { error: "CMS_ERROR" }> => {
    const out: Record<string, { code: string; name: string; qty: number }[]> = {};
    for (const cd of list) {
      const r = await jQuery.ajax({ url: "/Sys/GetList", type: "GET", dataType: "json", contentType: "Application/json", data: { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd } });
      if (!r || r.err != 0) return { error: "CMS_ERROR" };
      out[cd] = (r.data || []).map((x) => ({ code: String(x.prod_cd || "").trim(), name: String(x.prod_nm || ""), qty: Number(x.qty) || 0 }));
    }
    return { out };
  }, list, compsOutSchema, "CMS 구성품");
  if (isFail(a)) return a;
  const comps = [...new Set(Object.values(a.out).flat().map((x) => x.code))];
  const cost: Record<string, number> = {};
  for (const part of chunks(comps, 25)) {
    const r = await run(ctx, env.cms + "/ImsReport/Stock", async (comps: string[]): Promise<{ cost: Record<string, number> } | { error: "CMS_ERROR"; detail?: string }> => {
      await new Promise((r) => setTimeout(r, 1500));
      const base = getRequestParam("frmMain");
      Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: "", sdt: "", edt: "", qty: "0", biz_curr: "1", xrate: "1" });
      const cost: Record<string, number> = {};
      try {
        for (const c of comps) {
          apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/stock/stocks", data: Object.assign({}, base, { prod_cd: c }) });
          const r = await apiHelper.sendGet();
          if (r.resultCode !== "0000") throw new Error(String(r.resultMessage || "CMS"));
          const m = (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === c.toLowerCase());
          const m0 = m[0];
          cost[c] = m0 ? Number(m0.stock_ucost) || 0 : 0;
        }
      } catch (e) { return { error: "CMS_ERROR", detail: String((e as Error).message).slice(0, 80) }; }
      return { cost };
    }, part, costSchema, "CMS 평균단가");
    if (isFail(r)) return r;
    Object.assign(cost, r.cost);
  }
  const rows: CostsResponse["rows"] = {};
  for (const cd of list) {
    const cs = (a.out[cd] ?? []).map((x) => ({ ...x, ucost: cost[x.code] ?? 0 }));
    rows[cd] = { cost: sumCost(cs), costMissing: cs.filter((x) => !x.ucost).map((x) => x.code), comps: cs, none: !cs.length };
  }
  return { rows };
}
