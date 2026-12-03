import "server-only";
// 마진계산기 전용 빠른 조회: 화면을 띄우지 않고 CMS·스타일코리안이 화면에서 부르는 API 를 같은 출처의 API 전용 탭에서 직접 병렬 호출한다 (읽기 전용).
//  CMS  /Sys/GetList (USP_PROD R07 = 상품구성)
//       /ImsApi/api/get/report/stock/stocks (재고 리포트: 상품코드 앞부분 검색 → 앞부분 묶음마다 전체·SK-WH·오포 3번)
//       /ImsApi/api/get/report/sales/seq-prod (매출순서-상품: 온라인·SK-WH, 코드마다)
//  SK   /admin/api/v2/admin/products?search= (상품 목록: SKU·이름·판매가·시중가·재고)
// 로그인이 풀려 있으면 CMS 는 인증 서버로 이동하고(JSON 아님), 스타일코리안은 401/403 을 준다 → 각 로그인 필요 오류로 돌려준다.
import { z } from "zod";
import { runInTab, type Fail } from "./aside";
import { env } from "./env";
import { prefixGroups, type PrefixGroup } from "@/shared/rules/prefix";

const SK_WH = "WH000045"; // SK-WH
const OPO_WH = "WH000028"; // 오포
const SALES_DAYS = 14;

const compSchema = z.object({ code: z.string(), name: z.string(), qty: z.number() });
const skSchema = z.union([
  z.object({ name: z.string(), price: z.number().nullable(), msrp: z.number().nullable(), stock: z.number().nullable() }),
  z.object({ error: z.enum(["SK_NONE", "SK_MANY"]) }),
]);
const schema = z.object({
  comps: z.record(z.string(), z.array(compSchema)),
  stock: z.record(z.string(), z.object({ ucost: z.number(), known: z.boolean(), skAvail: z.number(), opoAvail: z.number() })),
  sales: z.record(z.string(), z.number()),
  sk: z.record(z.string(), skSchema),
});
export type MarginRaw = z.infer<typeof schema>;

type Args = { cms: string; sk: string; codes: string[]; skWh: string; opoWh: string; sdt: string; edt: string };
type Helpers = { groups: (codes: string[]) => PrefixGroup[] };

const ymd = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

/** 번들코드 여러 건의 구성품·단가·재고·판매량(CMS)과 이름·가격·재고(스타일코리안)를 한 번에 읽는다 */
export function marginRaw(codes: string[]): Promise<MarginRaw | Fail> {
  const now = new Date();
  const args: Args = { cms: env.cms, sk: env.sk, codes, skWh: SK_WH, opoWh: OPO_WH, sdt: ymd(new Date(now.getTime() - SALES_DAYS * 864e5)), edt: ymd(now) };
  return runInTab({
    url: "about:blank", noTab: true, args, helpers: { groups: prefixGroups }, schema, title: "마진 조회 (API)",
    job: async (_t, A, H: Helpers) => {
      const [cms, sk] = await Promise.all([apiTab(A.cms, "/favicon.ico"), apiTab(A.sk, "/api/v2/admin/auth/me")]);
      // CMS 쪽: 1) 상품구성 → (샌드박스에서 앞부분 묶음 계산) → 2) 재고 묶음 · 판매량을 병렬로
      type CmsPart = Pick<MarginRaw, "comps" | "stock" | "sales"> | { error: "CMS_LOGIN_REQUIRED" | "CMS_ERROR"; detail?: string };
      const cmsJob = (async (): Promise<CmsPart> => {
        const c1 = await cms.evaluate(async (codes: string[]) => {
          const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
          const res = await Promise.all(codes.map(async (cd) => {
            const r = await fetch("/Sys/GetList?" + q({ sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd }), { credentials: "include", headers: { "X-Requested-With": "XMLHttpRequest" } });
            if (!r.url.startsWith(location.origin + "/")) return "login";
            try { return (await r.json()) as { err?: unknown; data?: Record<string, unknown>[] }; } catch { return "login"; }
          }));
          if (res.includes("login")) return { error: "CMS_LOGIN_REQUIRED" as const };
          const comps: Record<string, { code: string; name: string; qty: number }[]> = {};
          for (let i = 0; i < codes.length; i++) {
            const j = res[i];
            if (!j || typeof j === "string" || Number(j.err) !== 0) return { error: "CMS_ERROR" as const };
            comps[codes[i] as string] = (j.data ?? []).map((x) => ({ code: String(x.prod_cd ?? "").trim(), name: String(x.prod_nm ?? ""), qty: Number(x.qty) || 0 }));
          }
          return { comps };
        }, A.codes);
        if (c1.error !== undefined || !c1.comps) return { error: c1.error ?? "CMS_ERROR" };
        const all = [...new Set(Object.values(c1.comps).flat().map((x) => x.code))];
        const c2 = await cms.evaluate(async (a: { all: string[]; groups: PrefixGroup[]; skWh: string; opoWh: string; sdt: string; edt: string }) => {
          const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
          let login = false;
          const get = async (u: string): Promise<{ ResultCode?: unknown; Data?: Record<string, unknown>[] } | null> => {
            const r = await fetch(u, { credentials: "include", headers: { "X-Requested-With": "XMLHttpRequest" } });
            if (!r.url.startsWith(location.origin + "/")) { login = true; return null; }
            try { return (await r.json()) as { ResultCode?: unknown; Data?: Record<string, unknown>[] }; } catch { login = true; return null; }
          };
          const same = (x: Record<string, unknown>, c: string) => String(x.prod_cd ?? "").trim().toLowerCase() === c.toLowerCase();
          const ok = (j: { ResultCode?: unknown } | null | undefined) => !!j && String(j.ResultCode) === "0000";
          const sBase = { comp_cd: "CO000001", wh_cds: "", brand_cd: "", brand_nm: "", barcode: "", dept_cd: "", prod_nm: "", biz_gbn: "", sales_rate: "", sdt: "", edt: "", qty: "0", qty_ob: "O", amt: "0", amt_ob: "O", biz_curr: "1", xrate: "1", s_crdt_rate: "", sku_status: "", curr_lang: "KOR" };
          const pBase = { sdt: a.sdt, edt: a.edt, comp_cd: "CO000001", whouse_cd: a.skWh, dept_cd: "", cust_cd: "", cust_nm: "", ban_cds: "", onoff_gbn: "O", order_by: "A", order_seq: "D", brand_cd: "", brand_nm: "", cntry_nm: "", cntry_cd: "", biz_gbn: "", prod_nm: "", curr_lang: "KOR" };
          const whs = ["", a.skWh, a.opoWh];
          const [st, sa] = await Promise.all([
            Promise.all(a.groups.map((g) => Promise.all(whs.map((wh) => get("/ImsApi/api/get/report/stock/stocks?" + q({ ...sBase, prod_cd: g.prefix, whouse_cd: wh })))))),
            Promise.all(a.all.map((c) => get("/ImsApi/api/get/report/sales/seq-prod?" + q({ ...pBase, prod_cd: c })))),
          ]);
          if (login) return { error: "CMS_LOGIN_REQUIRED" as const };
          const stock: Record<string, { ucost: number; known: boolean; skAvail: number; opoAvail: number }> = {}; // known=false: 재고 리포트에 행이 없어 평균단가를 모름. 행이 있고 0원이면 FOC
          for (let i = 0; i < a.groups.length; i++) {
            const g = a.groups[i] as { prefix: string; codes: string[] };
            const [tot, skw, opo] = st[i] ?? [];
            if (!ok(tot) || !ok(skw) || !ok(opo)) return { error: "CMS_ERROR" as const, detail: "재고 리포트" };
            const sum = (j: { Data?: Record<string, unknown>[] } | null | undefined, c: string) => (j?.Data ?? []).filter((x) => same(x, c)).reduce((s, x) => s + (Number(x.avail_qty) || 0), 0);
            for (const c of g.codes) {
              const a0 = (tot?.Data ?? []).find((x) => same(x, c));
              stock[c] = { ucost: a0 ? Number(a0.stock_ucost) || 0 : 0, known: !!a0 && a0.stock_ucost != null, skAvail: sum(skw, c), opoAvail: sum(opo, c) };
            }
          }
          const sales: Record<string, number> = {};
          for (let i = 0; i < a.all.length; i++) {
            const j = sa[i], c = a.all[i] as string;
            if (!ok(j)) return { error: "CMS_ERROR" as const, detail: "판매 리포트" };
            sales[c] = (j?.Data ?? []).filter((x) => same(x, c)).reduce((s, x) => s + (Number(x.qtot) || 0), 0);
          }
          return { stock, sales };
        }, { all, groups: H.groups(all), skWh: A.skWh, opoWh: A.opoWh, sdt: A.sdt, edt: A.edt });
        if (c2.error !== undefined || !c2.stock || !c2.sales) return c2.detail ? { error: c2.error ?? "CMS_ERROR", detail: c2.detail } : { error: c2.error ?? "CMS_ERROR" };
        return { comps: c1.comps, stock: c2.stock, sales: c2.sales };
      })();
      // 스타일코리안 쪽: SKU 마다 목록 검색 API 를 동시에
      const skJob = sk.evaluate(async (codes: string[]) => {
        const out: Record<string, { name: string; price: number | null; msrp: number | null; stock: number | null } | { error: "SK_NONE" | "SK_MANY" }> = {};
        let login = false, bad = false;
        await Promise.all(codes.map(async (code) => {
          const r = await fetch("/admin/api/v2/admin/products?" + new URLSearchParams({ page: "1", limit: "100", search: code, searchField: "all" }).toString(), { credentials: "include" });
          if (r.status === 401 || r.status === 403) { login = true; return; }
          if (!r.ok) { bad = true; return; }
          const j = (await r.json()) as { products?: Record<string, unknown>[] };
          const hit = (j.products ?? []).filter((p) => p.sku === code);
          const p0 = hit[0];
          const n = (v: unknown) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(v));
          out[code] = hit.length === 1 && p0 ? { name: String(p0.name ?? ""), price: n(p0.price), msrp: n(p0.compareAtPrice), stock: n(p0.stock) } : { error: hit.length ? "SK_MANY" : "SK_NONE" };
        }));
        if (login) return { error: "SK_LOGIN_REQUIRED" as const };
        if (bad) return { error: "SK_TIMEOUT" as const };
        return out;
      }, A.codes);
      const [c, s] = await Promise.all([cmsJob, skJob]);
      if ("error" in c) return c;
      if ("error" in s && typeof s.error === "string") return { error: s.error };
      return { comps: c.comps, stock: c.stock, sales: c.sales, sk: s as MarginRaw["sk"] };
    },
  });
}
