// 실제 로그인 한 번으로 세션 인계 가능 여부를 점검한다 (사용자가 직접 로그인·2차 인증을 마친다).
// 사용: npx tsx --conditions react-server scripts/probe-session.ts [cms|sk|both]
// 출력: 쿠키 이름·도메인·httpOnly/secure(값은 출력하지 않음), 이동 경로(호스트·경로·쿼리 이름만), 토큰처럼 보이는 쿼리 이름,
//       저장한 세션의 서버 HTTP 요청 가능 여부, Aside 로 세션을 옮겼다 지우는 시험 결과, 계정 정보가 보이는 위치 후보.
import { asideSpace } from "../src/server/slots";
import { playwrightLogin } from "../src/server/pw-login";
import { saveState, deleteState } from "../src/server/session-store";
import { cmsGetJson, probeHttp } from "../src/server/http-session";
import { testHandoff } from "../src/server/swap";
import { siteCookies } from "../src/server/handoff";
import type { Site, Slot } from "../src/server/session";

const TOKEN = /token|ticket|code|auth|sso|key|guid|sid|session|jwt|otp/i;

async function probe(site: Site) {
  console.log(`\n===== ${site === "cms" ? "CMS" : "스타일코리안"} =====\n열린 Chrome 창에서 로그인(2차 인증 포함)을 마치세요. (5분 안)`);
  const slot: Slot = { key: "probe", space: asideSpace(), login: { cms: { state: "check", at: 0 }, sk: { state: "check", at: 0 } }, pending: {}, handoff: {}, http: {} };
  const run = await playwrightLogin(site, {
    signal: { cancelled: false },
    onLoggedIn: async (page) => {
      // 계정 이름/아이디가 보이는 위치 후보: 짧은 글자에 '@' 또는 '님'이 들어간 요소의 경로 (내용은 본인 터미널에만 나온다)
      const cands = await page.evaluate(() => {
        const out: string[] = [];
        document.querySelectorAll<HTMLElement>("header *, nav *, [class*=user], [class*=profile], [class*=account], [id*=user], [id*=login]").forEach((e) => {
          const t = (e.children.length === 0 ? e.innerText : "").trim();
          if (t && t.length < 60 && /@|님/.test(t)) out.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${e.className && typeof e.className === "string" ? "." + e.className.split(/\s+/).slice(0, 2).join(".") : ""}  "${t}"`);
        });
        return [...new Set(out)].slice(0, 8);
      }).catch(() => [] as string[]);
      console.log("계정 정보 위치 후보:", cands.length ? cands : "(찾지 못함)");
    },
  });
  if (!run) { console.log("로그인이 확인되지 않았습니다(시간 초과·창 닫힘)."); return; }
  console.log("이동 경로(호스트 경로 [쿼리이름]):");
  for (const c of run.chain) console.log("  ", c.host, c.path, c.paramNames.length ? "[" + c.paramNames.join(",") + "]" : "", c.paramNames.some((n) => TOKEN.test(n)) ? "  <- 토큰처럼 보이는 이름" : "");
  const mine = siteCookies(run.cookies, site);
  console.log(`쿠키 ${mine.length}개 (이 사이트 도메인):`);
  for (const c of mine) console.log("  ", c.name.padEnd(28), c.domain.padEnd(28), c.httpOnly ? "httpOnly" : "plain   ", c.secure ? "secure" : "      ", c.expires > 0 ? "영구" : "세션");
  console.log(`  -> Aside 로 옮길 수 있는 쿠키(httpOnly 아님): ${mine.filter((c) => !c.httpOnly).length}개 / httpOnly ${mine.filter((c) => c.httpOnly).length}개`);
  saveState("probe", site, run.cookies);
  const h = await probeHttp(slot, site);
  console.log("저장한 세션으로 서버 HTTP 요청:", h.state, "-", h.note);
  if (site === "cms") {
    const j = await cmsGetJson(slot, "probe-cmps", "/Sys/GetList", { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: "__probe__" });
    console.log("CMS /Sys/GetList JSON 응답:", j ? "예(JSON)" : "아니오(대체 필요)");
  }
  const t = await testHandoff(slot, site);
  console.log("Aside 로 세션을 옮겼다 지우는 시험:", t.ok ? "성공" : "실패", "-", t.note);
  deleteState("probe");
}

async function main() {
  const arg = process.argv[2] ?? "both";
  for (const site of (arg === "both" ? ["cms", "sk"] : [arg]) as Site[]) await probe(site);
  process.exit(0);
}
void main();
