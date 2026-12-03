// 처음 실행 점검: `npm run doctor`. Node 버전 · Aside 설치/로그인/브라우저 연결 · 포트 · 설정을 확인하고 다음에 할 일을 한국어로 알려 준다.
// 비밀번호·쿠키는 다루지 않는다. 사이트(CMS·스타일코리안) 로그인은 앱을 켠 뒤 상단바 칩에서 확인한다.
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { resolveAsideBin, runAside } from "../src/server/aside-cli";
import { parseAside } from "../src/shared/rules/aside-status";

const PORT = Number(process.env.PORT ?? 4310);
type Level = "ok" | "warn" | "fail";
const out: { level: Level; msg: string; next?: string }[] = [];
const add = (level: Level, msg: string, next?: string) => out.push(next ? { level, msg, next } : { level, msg });

function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, "127.0.0.1");
  });
}

async function main(): Promise<void> {
  const major = Number(process.versions.node.split(".")[0]);
  if (major >= 20) add("ok", `Node.js ${process.versions.node}`);
  else add("fail", `Node.js ${process.versions.node} (20 이상 필요)`, "https://nodejs.org 에서 LTS 버전을 설치하세요.");

  if (fs.existsSync(path.join(process.cwd(), "node_modules"))) add("ok", "의존성 설치됨 (node_modules)");
  else add("fail", "의존성이 설치되지 않았습니다.", "이 폴더에서 `npm ci` 를 실행하세요.");

  const bin = resolveAsideBin();
  const st = await runAside(["account", "status"]);
  const pr = st.code === 0 ? await runAside(["host", "profiles"]) : null;
  const a = parseAside(st, pr, process.env.ASIDE_PROFILE ?? "");
  if (a.state === "ok") add("ok", `Aside 정상 (${a.account ?? "계정 확인됨"}) — ${bin}`);
  else if (a.state === "login") add("fail", "Aside 계정 로그인이 안 되어 있습니다.", "Aside 앱을 열어 계정에 로그인하세요. (자동화할 수 없는 단계입니다)");
  else add("fail", `Aside를 사용할 수 없습니다: ${a.detail}`, `Aside 앱을 설치/실행하세요. 실행 파일 위치가 다르면 .env.local 에 ASIDE_BIN=전체경로 를 적으세요. (찾은 경로: ${bin})`);

  const free = await portFree(PORT);
  if (free) add("ok", `포트 ${PORT} 사용 가능`);
  else {
    const alive = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok).catch(() => false);
    if (alive) add("ok", `SK MD 업무포털이 이미 포트 ${PORT} 에서 실행 중입니다.`);
    else add("fail", `포트 ${PORT} 를 다른 프로그램이 쓰고 있습니다.`, "그 프로그램을 끄거나 PORT 환경 변수로 다른 포트를 지정하세요.");
  }

  if (fs.existsSync(path.join(process.cwd(), ".next", "BUILD_ID"))) add("ok", "빌드됨 (.next)");
  else add("warn", "아직 빌드하지 않았습니다.", "start.cmd(맥/리눅스는 start.sh) 가 처음 실행할 때 자동으로 빌드합니다. 몇 분 걸릴 수 있습니다.");

  const mark = { ok: "[ 정상 ]", warn: "[ 주의 ]", fail: "[ 필요 ]" } as const;
  for (const r of out) console.log(`${mark[r.level]} ${r.msg}${r.next ? `\n           다음에 할 일: ${r.next}` : ""}`);
  const bad = out.some((r) => r.level === "fail");
  console.log(bad
    ? "\n위 [ 필요 ] 항목을 해결한 뒤 `npm run doctor` 를 다시 실행하세요."
    : `\n준비 완료. start.cmd 로 켠 뒤 브라우저에서 http://127.0.0.1:${PORT} 를 열고, 상단바의 CMS · 스타일코리안 칩이 \"로그인 필요\"이면 눌러서 Aside 창에서 로그인하세요.`);
  process.exitCode = bad ? 1 : 0;
}

void main();
