// CMS 요청 발견용(읽기 전용): 저장된 사용자 세션으로 헤드리스 Chrome 을 열어, 예전 코드가 쓰던 화면·호출이 실제로 보내는 요청을 기록한다.
// 값은 출력하지 않는다(쿼리 값은 일부 허용 키만). 사용: npx tsx --conditions react-server scripts/discover-cms.ts <세션해시> [상품코드]
import { chromium } from "playwright-core";
import { loadState } from "../src/server/session-store";
import { env } from "../src/server/env";

const KEY = process.argv[2] ?? "";
const CD = process.argv[3] ?? "FRRM02-bw3";
const SHOW = /^(sp_name|sp_mode|mode|whouse_cd|onoff_gbn|prod_gbn|class1|curr_page|page_rows|block_gbn|comp_cd|biz_curr|xrate|qty|prod_cd|sdt|edt|endpoint|key_val|curr_lang|base_key|record_count)$/i;

async function main() {
  const cookies = loadState(KEY, "cms");
  if (!cookies) throw new Error("저장된 CMS 세션이 없습니다");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext();
  await ctx.addCookies(cookies.map((c) => ({ name: c.name, value: c.value, domain: c.domain, path: c.path, expires: c.expires, httpOnly: c.httpOnly, secure: c.secure })));
  // 쓰기 방지: GET/HEAD 와 읽기 전용 조회 POST(/Sys/GetList, /Sys/GetSessionValue) 외에는 전송 전에 차단
  await ctx.route("**/*", async (route) => { const m = route.request().method(); if (m === "GET" || m === "HEAD" || m === "OPTIONS" || /\/Sys\/(GetList|GetSessionValue)$/.test(new URL(route.request().url()).pathname)) await route.continue(); else await route.abort(); });
  const page = await ctx.newPage();
  await page.addInitScript("window.__name = (f) => f");
  const seen: string[] = [];
  const mark = (s: string) => { seen.push("--- " + s); console.log("\n### " + s); };
  page.on("request", (r) => {
    const t = r.resourceType();
    if (!["xhr", "fetch", "document"].includes(t)) return;
    const u = new URL(r.url());
    if (!/siliconii\.com$/.test(u.hostname)) return;
    const q = [...u.searchParams.entries()].map(([k, v]) => (SHOW.test(k) ? `${k}=${v}` : k)).join("&");
    const h = r.headers();
    const hn = Object.keys(h).filter((k) => !/^(accept|accept-language|accept-encoding|user-agent|referer|host|connection|cache-control|pragma|sec-|upgrade|dnt|origin|cookie|content-length)/i.test(k));
    const body = r.postData();
    console.log(`${r.method()} ${t} ${u.hostname}${u.pathname}${q ? "?" + q : ""}  extra-headers=[${hn.join(",")}]${h.cookie ? " cookie:yes" : ""}${body ? " body-keys=[" + [...new URLSearchParams(body).keys()].join(",") + "]" : ""}`);
  });

  mark("ProdList 열기");
  await page.goto(env.cms + "/Code/ProdList", { waitUntil: "networkidle" }).catch(() => undefined);
  console.log("최종 주소:", new URL(page.url()).hostname + new URL(page.url()).pathname);

  mark("옛 코드의 목록 ajax (ProdProcess/List)");
  const list = await page.evaluate(async () => {
    const r = await jQuery.ajax({ url: "/ProdProcess/List", type: "GET", dataType: "json", contentType: "Application/json", data: { mode: "R00", key_val: "", block_gbn: "F", block_pages: 10, page_rows: 100, curr_block: 1, curr_page: 1, base_key: "", curr_lang: "KOR", prod_gbn: "ST" } });
    const d = r.data || [];
    return { n: d.length, keys: Object.keys(d[0] || {}), prodGbnSample: d[0] ? d[0].prod_gbn : null, flagName: d[0] ? gfnGetFlagName("prod_gbn", d[0].prod_gbn) : null, hasFlagFn: typeof gfnGetFlagName };
  }).catch((e: Error) => ({ error: e.message }));
  console.log(JSON.stringify(list));

  mark("gfnGetFlagName 의 prod_gbn 매핑");
  console.log(JSON.stringify(await page.evaluate(() => { const out: Record<string, string | undefined> = {}; for (const c of ["ST", "SG", "PR", "SI", "BD", "SO"]) out[c] = gfnGetFlagName("prod_gbn", c); return out; }).catch((e: Error) => ({ error: e.message }))));

  mark(`ProdEdit ${CD}`);
  await page.goto(`${env.cms}/Code/ProdEdit?mode=MOD&key_val=${encodeURIComponent(CD)}&prod_cd=${encodeURIComponent(CD)}`, { waitUntil: "networkidle" }).catch(() => undefined);
  console.log(JSON.stringify(await page.evaluate(() => ({ forms: [...document.forms].map((f) => f.name || f.id), hasFrm: !!document.querySelector("form[name=frmMain]"), prodCd: (document.querySelector<HTMLInputElement>('[name="prod_cd"]') || { value: "" }).value ? "있음" : "없음" }))));
  const html = await page.content();
  console.log("ProdEdit HTML 길이:", html.length);

  mark(`ProdCmps ${CD}`);
  await page.goto(`${env.cms}/Code/ProdCmps?prod_cd=${encodeURIComponent(CD)}`, { waitUntil: "networkidle" }).catch(() => undefined);

  mark("ImsReport/Stock (예전 코드 호출)");
  await page.goto(env.cms + "/ImsReport/Stock", { waitUntil: "networkidle" }).catch(() => undefined);
  await page.waitForTimeout(1800);
  const stock = await page.evaluate(async (cd) => {
    const base = getRequestParam("frmMain");
    Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: "WH000045", sdt: "", edt: "", qty: "0", prod_cd: cd });
    apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/stock/stocks", data: base });
    const r = await apiHelper.sendGet();
    return { code: r.resultCode, n: (r.data || []).length, keys: Object.keys((r.data || [])[0] || {}).slice(0, 12) };
  }, CD).catch((e: Error) => ({ error: e.message }));
  console.log(JSON.stringify(stock));
  // 토큰 헤더의 출처(이름만)
  console.log(JSON.stringify(await page.evaluate(() => ({ localStorage: Object.keys(localStorage), sessionStorage: Object.keys(sessionStorage), cookieNames: document.cookie.split(";").map((c) => c.split("=")[0]?.trim()), apiHelperKeys: Object.keys(apiHelper as object) }))));

  mark("ImsReport/SaleSeqProd");
  await page.goto(env.cms + "/ImsReport/SaleSeqProd", { waitUntil: "networkidle" }).catch(() => undefined);
  await page.waitForTimeout(1800);
  const sales = await page.evaluate(async (cd) => {
    const base = getRequestParam("frmMain");
    Object.assign(base, { curr_lang: "KOR", comp_cd: "CO000001", whouse_cd: "WH000045", onoff_gbn: "O", sdt: "2026-11-18", edt: "2026-12-02", prod_cd: cd });
    apiHelper.setting({ config: enumApiType.ims, endpoint: "/api/get/report/sales/seq-prod", data: base });
    const r = await apiHelper.sendGet();
    return { code: r.resultCode, n: (r.data || []).length, keys: Object.keys((r.data || [])[0] || {}).slice(0, 14) };
  }, CD).catch((e: Error) => ({ error: e.message }));
  console.log(JSON.stringify(sales));

  await browser.close();
  void seen;
}
void main().then(() => process.exit(0));
