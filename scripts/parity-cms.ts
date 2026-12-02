// 이식 동등성(CMS, 읽기 전용): 예전 방식(화면 안에서 jQuery/apiHelper 로 호출한 값)과 새 방식(카탈로그 HTTP)의 결과를 같은 상품으로 비교한다.
// 사용: npx tsx --conditions react-server scripts/parity-cms.ts <세션해시> [상품코드] [등록자]
import { chromium } from "playwright-core";
import { loadStoredState } from "../src/server/session-store";
import * as C from "../src/server/cms";
import { margin } from "../src/server/bundle";
import type { Ctx } from "../src/server/guard";

const KEY = process.argv[2] ?? "";
const CD = process.argv[3] ?? "FRRM02-bw3";
const WHO = process.argv[4] ?? "harrison";
const ctx = { key: KEY } as unknown as Ctx;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const line = (name: string, ok: boolean, extra = "") => console.log(`${ok ? "같음" : "다름"}  ${name}${extra ? "  " + extra : ""}`);

async function main() {
  const st = loadStoredState(KEY, "cms");
  if (!st) throw new Error("저장된 CMS 세션이 없습니다");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const bctx = await browser.newContext({ storageState: { cookies: st.cookies.map((c) => ({ ...c, sameSite: "Lax" as const })), origins: [] } });
  await bctx.route("**/*", async (r) => { const m = r.request().method(); if (m !== "GET" && m !== "HEAD") await r.abort(); else await r.continue(); });
  const page = await bctx.newPage();
  await page.addInitScript('window.__name = (f) => f'); // tsx(esbuild) 변환 보조
  const open = async (path: string) => { await page.goto("https://cms.siliconii.com" + path, { waitUntil: "networkidle" }); await page.waitForTimeout(1500); };

  // 1) 목록(세트상품 최근 1,000건): 예전 = 화면 안 ajax + gfnGetFlagName, 새 = cms.list
  await open("/Code/ProdList");
  const oldRows = await page.evaluate(async () => {
    const F = ["prod_cd", "prod_nm", "prod_gbn", "mnuf_nm", "bar_code", "brand_nm", "line_nm", "class1_nm", "class2_nm", "price", "use_yn", "rgst_user"];
    const rows: Record<string, string>[] = [];
    for (let p = 1; p <= 10; p++) {
      const r = await jQuery.ajax({ url: "/ProdProcess/List", type: "GET", dataType: "json", contentType: "Application/json", data: { mode: "R00", key_val: "", block_gbn: "F", block_pages: 10, page_rows: 100, curr_block: 1, curr_page: p, base_key: "", curr_lang: "KOR", prod_gbn: "ST" } });
      const d = r.data || [];
      d.forEach((x) => { const o: Record<string, string> = {}; F.forEach((k) => { o[k] = x[k] == null ? "" : String(x[k]); }); o.prod_gbn = gfnGetFlagName("prod_gbn", x.prod_gbn) || String(x.prod_gbn); rows.push(o); });
      if (d.length < 100) break;
    }
    return rows;
  });
  const oldWho = oldRows.filter((x) => (x.rgst_user ?? "").trim().toLowerCase() === WHO);
  const n = await C.list(ctx, WHO, 1, true, false);
  if ("error" in n) { console.log("목록 오류", n.error); } else {
    line(`목록(등록자 ${WHO}) 총 건수`, n.total === oldWho.length, `예전 ${oldWho.length} / 새 ${n.total}, 스캔 ${n.scanned} vs ${oldRows.length}`);
    line("목록 첫 쪽 행 내용", same(n.rows, oldWho.slice(0, n.size)));
  }
  // 2) 구성품
  await open(`/Code/ProdCmps?prod_cd=${CD}`);
  const oldCmps = await page.evaluate(async (cd) => {
    const r = await jQuery.ajax({ url: "/Sys/GetList", type: "GET", dataType: "json", contentType: "Application/json", data: { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: cd } });
    return (r.data || []).map((x) => { const o: Record<string, string> = {}; ["prod_cd", "prod_nm", "qty", "mnuf_nm", "brand_nm", "line_nm", "class1_nm", "class2_nm", "weight", "price"].forEach((k) => { o[k] = x[k] == null ? "" : String(x[k]); }); return o; });
  }, CD);
  const nc = await C.cmps(ctx, CD);
  line(`구성품 ${CD}`, !("error" in nc) && same(nc.rows, oldCmps), `${oldCmps.length}건`);
  // 3) 이름
  const nn = await C.name(ctx, CD);
  line("상품명", !("error" in nn), "error" in nn ? nn.error : "");
  // 4) 재고·판매·평균단가: 구성품 코드들로
  const codes = oldCmps.map((x) => (x.prod_cd ?? "").trim());
  await open("/ImsReport/Stock");
  const oldStock = await page.evaluate(async (list) => {
    const out: Record<string, { ucost: number; sk: number; opo: number }> = {};
    const base = getRequestParam("frmMain"); Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", sdt: "", edt: "", qty: "0", biz_curr: "1", xrate: "1" });
    const get = async (code: string, wh: string) => { apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/stock/stocks", data: Object.assign({}, base, { prod_cd: code, whouse_cd: wh }) }); const r = await apiHelper.sendGet(); return (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === code.toLowerCase()); };
    for (const c of list) { const all = await get(c, ""), sk = await get(c, "WH000045"), opo = await get(c, "WH000028"); const s = (rows: PageRow[]) => rows.reduce((t, x) => t + (Number(x.avail_qty) || 0), 0); const a0 = all[0]; out[c] = { ucost: a0 ? Number(a0.stock_ucost) || 0 : 0, sk: s(sk), opo: s(opo) }; }
    return out;
  }, codes);
  const ni = await C.compInfo(ctx, codes);
  line("구성품 평균단가·SK/오포 가용재고", !("error" in ni) && codes.every((c) => same({ ucost: ni.data[c]?.ucost, sk: ni.data[c]?.skAvail, opo: ni.data[c]?.opoAvail }, oldStock[c])), JSON.stringify(Object.fromEntries(codes.map((c) => [c, oldStock[c]]))));
  await open("/ImsReport/SaleSeqProd");
  const oldSales = await page.evaluate(async (list) => {
    const f = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), now = new Date();
    const base = getRequestParam("frmMain"); Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: "WH000045", onoff_gbn: "O", sdt: f(new Date(now.getTime() - 14 * 864e5)), edt: f(now) });
    const out: Record<string, number> = {};
    for (const c of list) { apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/sales/seq-prod", data: Object.assign({}, base, { prod_cd: c }) }); const r = await apiHelper.sendGet(); out[c] = (r.data || []).filter((x) => String(x.prod_cd || "").trim().toLowerCase() === c.toLowerCase()).reduce((s, x) => s + (Number(x.qtot) || 0), 0); }
    return out;
  }, codes);
  const ns = await C.salesRecent(ctx, codes);
  line("최근 14일 판매수량", !("error" in ns) && same(ns.out, oldSales), JSON.stringify(oldSales));
  // 5) 공급가(costs)
  const nco = await C.costsBatch(ctx, [CD]);
  const expect = Math.round(oldCmps.reduce((s, x) => s + (oldStock[(x.prod_cd ?? "").trim()]?.ucost ?? 0) * Number(x.qty), 0) * 100) / 100;
  line("공급가 합계(costs)", !("error" in nco) && nco.rows[CD]?.cost === expect, `예전 ${expect} / 새 ${"error" in nco ? nco.error : nco.rows[CD]?.cost}`);
  // 6) 상세: 같은 화면 DOM 읽기(헤드리스) — 예전 코드와 같은 함수라 필드 수만 확인
  const nd = await C.detail(ctx, CD);
  line("상세(헤드리스 DOM)", !("error" in nd), "error" in nd ? nd.error : nd.sections.map((s) => s.fields.filter((f) => f[1]).length + "/" + s.fields.length).join(" "));
  // 7) 마진: 스타일코리안 필요 — 카탈로그가 없으면 SK_CATALOG_MISSING
  const nm = await margin(ctx, CD);
  console.log("마진:", "error" in nm ? nm.error : "ok");
  await browser.close();
}
void main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
