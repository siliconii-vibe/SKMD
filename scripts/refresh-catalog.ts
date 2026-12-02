// 카탈로그 갱신(발견용): 서버 관리자가 Aside 안에서 CMS·스타일코리안에 한 번 로그인해 둔 상태에서, Aside 로 화면을 열어
// 화면이 보내는 fetch/XHR 요청 주소(경로·쿼리 이름)를 모아 actions/*.yaml 과 비교할 목록을 출력한다. 쓰기 요청은 보내지 않는다(화면을 열기만 한다).
// 사용: npx tsx --conditions react-server scripts/refresh-catalog.ts [cms|sk]
// 요청 방식·본문·헤더까지의 정밀 기록은 scripts/discover-cms.ts · discover-sk.ts(헤드리스 Chrome, 쓰기 차단)로 한다.
import { runInTab } from "../src/server/aside";
import { z } from "zod";
import { loadCatalog } from "../src/server/catalog/loader";

const SCREENS: Record<string, string[]> = {
  cms: ["https://cms.siliconii.com/Code/ProdList", "https://cms.siliconii.com/ImsReport/Stock", "https://cms.siliconii.com/ImsReport/SaleSeqProd"],
  sk: ["https://www.stylekorean.com/admin/products", "https://www.stylekorean.com/admin/products/new"],
};

async function main() {
  const site = process.argv[2] === "sk" ? "sk" : "cms";
  const known = new Set([...loadCatalog().values()].filter((a) => a.site === site).map((a) => a.request.path));
  for (const url of SCREENS[site] ?? []) {
    const r = await runInTab({
      space: { id: "aside", incognito: false }, url: "about:blank", args: { url }, schema: z.object({ paths: z.array(z.string()) }), title: "카탈로그 발견",
      job: async (t, A) => {
        await t.goto(A.url, { waitUntil: "domcontentloaded" });
        await sleep(4000);
        return { paths: await t.evaluate(() => [...new Set(performance.getEntriesByType("resource").filter((e) => ["xmlhttprequest", "fetch"].includes((e as PerformanceResourceTiming).initiatorType)).map((e) => { const u = new URL(e.name); return u.pathname + (u.search ? "?" + [...u.searchParams.keys()].join("&") : ""); }))] as string[]) };
      },
    });
    console.log("\n" + url);
    if ("error" in r) { console.log("  실패:", r.error); continue; }
    for (const p of r.paths) console.log("  ", known.has(p.split("?")[0] ?? "") ? "카탈로그에 있음" : "새 요청     ", p);
  }
  process.exit(0);
}
void main();
