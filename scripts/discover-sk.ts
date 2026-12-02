// 스타일코리안 어드민 요청 발견(읽기 전용): 저장된 사용자 세션으로 헤드리스 Chrome 을 열어 화면이 보내는 요청을 기록한다.
// POST 등 쓰기 요청은 보내지 않는다(모든 GET/HEAD 외 요청은 전송 전에 차단). 값은 출력하지 않는다(쿼리 키 일부만).
// 사용: npx tsx --conditions react-server scripts/discover-sk.ts <세션해시> [SKU]
import { chromium } from "playwright-core";
import { loadStoredState } from "../src/server/session-store";

const KEY = process.argv[2] ?? "";
const SKU = process.argv[3] ?? "FRRS01-A";
async function main() {
  const st = loadStoredState(KEY, "sk");
  if (!st) throw new Error("저장된 스타일코리안 세션이 없습니다");
  console.log("저장소 키(이름만):", st.origins.map((o) => o.origin + " " + o.localStorage.map((x) => x.name).join(",")));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ storageState: { cookies: st.cookies.map((c) => ({ ...c, sameSite: "Lax" as const })), origins: st.origins.map((o) => ({ origin: o.origin, localStorage: o.localStorage })) } });
  const blocked: string[] = [];
  await ctx.route("**/*", async (route) => {
    const m = route.request().method();
    if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") { const rq = route.request(); const h = rq.headers(); blocked.push(`${m} ${new URL(rq.url()).pathname} content-type=${h["content-type"] ?? ""} 본문 ${(rq.postData() ?? "").length}자 헤더이름=[${Object.keys(h).filter((k) => /^(x-|authorization|next-)/i.test(k)).join(",")}]`); await route.abort(); return; }
    await route.continue();
  });
  const page = await ctx.newPage();
  const SHOW = /^(q|limit|page|isOnSale|isManualStock|searchField|sort|order)$/i;
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!/stylekorean\.com$/.test(u.hostname)) return;
    const t = r.resourceType();
    if (!["xhr", "fetch", "document"].includes(t) && !u.pathname.startsWith("/api")) return;
    const q = [...u.searchParams.entries()].map(([k, v]) => (SHOW.test(k) ? `${k}=${v}` : k)).join("&");
    const h = Object.keys(r.headers()).filter((k) => /^(x-|authorization|next-|rsc|content-type$)/i.test(k));
    console.log(`${r.method()} ${t} ${u.pathname}${q ? "?" + q : ""} headers=[${h.join(",")}]`);
  });
  const doc: string[] = [];
  page.on("response", async (res) => { if (/\/api\//.test(res.url())) console.log("  API 응답", res.status(), new URL(res.url()).pathname, res.headers()["content-type"]); const u = new URL(res.url()); if (res.request().resourceType() === "document" && /stylekorean\.com$/.test(u.hostname)) doc.push(`${res.status()} ${u.pathname} ct=${res.headers()["content-type"]}`); });
  const step = async (name: string, url: string) => { console.log("\n### " + name); await page.goto(url, { waitUntil: "networkidle" }).catch(() => undefined); await page.waitForTimeout(1500); };

  await step("목록 검색(SKU)", `https://www.stylekorean.com/admin/products?q=${encodeURIComponent(SKU)}&isOnSale=all`);
  console.log("본문 앞부분:", (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 160));
  console.log("최종:", new URL(page.url()).pathname, " 표 행 수:", await page.locator("table tbody tr").count());
  const id = await page.evaluate(() => { const a = [...document.querySelectorAll("a")].find((x) => /\/admin\/products\/\d+\/edit/.test(x.getAttribute("href") || "")); return a ? (a.getAttribute("href") || "").match(/\d+/)?.[0] ?? null : null; });
  console.log("상품 id 찾음:", !!id);
  const html = await page.content();
  console.log("__NEXT_DATA__:", /__NEXT_DATA__/.test(html), " RSC flight(self.__next_f):", /self\.__next_f/.test(html));
  if (id) await step("수정 화면(읽기)", `https://www.stylekorean.com/admin/products/${id}/edit`);
  await step("새 상품 화면(열기만)", "https://www.stylekorean.com/admin/products/new");
  const fileInputs = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement>("input[type=file]")].map((i) => ({ multiple: i.multiple, accept: i.accept })));
  console.log("파일 입력:", JSON.stringify(fileInputs));
  console.log("\n문서 응답:", doc.join(" | "));
  console.log("차단된 쓰기 요청:", blocked.length ? blocked : "없음");
  await browser.close();
}
void main().then(() => process.exit(0));
