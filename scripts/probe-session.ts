// 실제 로그인 한 번으로 세션 저장 방식을 점검한다 (사용자가 직접 로그인·2차 인증을 마친다).
// 사용: npx tsx --conditions react-server scripts/probe-session.ts [cms|sk|both]
// 출력: 쿠키 이름·도메인·httpOnly/secure(값은 출력하지 않음), 이동 경로(호스트·경로·쿼리 이름만), 브라우저 저장소(localStorage) 키 이름,
//       저장 세션으로 서버가 직접 요청이 되는지, 계정 정보가 보이는 위치 후보.
import { playwrightLogin } from "../src/server/pw-login";
import { saveState, deleteState } from "../src/server/session-store";
import { runAction } from "../src/server/catalog/runner";

const TOKEN = /token|ticket|code|auth|sso|key|guid|sid|session|jwt|otp/i;
type Site = "cms" | "sk";

async function probe(site: Site) {
  console.log(`\n===== ${site === "cms" ? "CMS" : "스타일코리안"} =====\n열린 Chrome 창에서 로그인(2차 인증 포함)을 마치세요. (5분 안)`);
  const run = await playwrightLogin(site, {
    signal: { cancelled: false },
    onLoggedIn: async (page) => {
      const cands = await page.evaluate(() => {
        const out: string[] = [];
        document.querySelectorAll<HTMLElement>("header *, nav *, [class*=user], [class*=profile], [class*=account], [id*=user], [id*=login]").forEach((e) => {
          const t = (e.children.length === 0 ? e.innerText : "").trim();
          if (t && t.length < 60 && /@|님/.test(t)) out.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}  "${t}"`);
        });
        return [...new Set(out)].slice(0, 8);
      }).catch(() => [] as string[]);
      console.log("계정 정보 위치 후보:", cands.length ? cands : "(찾지 못함)");
    },
  });
  if (!run) { console.log("로그인이 확인되지 않았습니다(시간 초과·창 닫힘)."); return; }
  console.log("이동 경로(호스트 경로 [쿼리이름]):");
  for (const c of run.chain) console.log("  ", c.host, c.path, c.paramNames.length ? "[" + c.paramNames.join(",") + "]" : "", c.paramNames.some((n) => TOKEN.test(n)) ? "  <- 토큰처럼 보이는 이름" : "");
  console.log(`쿠키 ${run.cookies.length}개:`);
  for (const c of run.cookies) console.log("  ", c.name.padEnd(28), c.domain.padEnd(28), c.httpOnly ? "httpOnly" : "plain   ", c.secure ? "secure" : "      ", c.expires > 0 ? "영구" : "세션");
  for (const o of run.state.origins) console.log("저장소:", o.origin, "localStorage 키:", o.localStorage.map((x) => x.name), "sessionStorage 키:", (o.sessionStorage ?? []).map((x) => x.name));
  saveState("probe", site, run.state);
  const r = await runAction("probe", site === "cms" ? "cms.prod.cmps" : "sk.auth.me", site === "cms" ? { prod_cd: "__probe__" } : {});
  console.log("저장 세션으로 서버 요청:", "error" in (r as object) ? "실패 " + (r as { error: string }).error : "성공");
  deleteState("probe");
}

async function main() {
  const arg = process.argv[2] ?? "both";
  for (const site of (arg === "both" ? ["cms", "sk"] : [arg]) as Site[]) await probe(site);
  process.exit(0);
}
void main();
