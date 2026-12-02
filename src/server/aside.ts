import "server-only";
// Aside 연결 (spec 4-1 방식 2): `aside mcp`(stdio MCP 서버)에 @modelcontextprotocol/sdk 클라이언트로 상시 연결한다.
// 공식 Node SDK 는 없다(npm 확인). 슬롯(프로필·incognito)마다 연결 1개를 열어 두고 재사용하며, 끊기면 다음 호출에서 자동 재연결한다.
// 나머지 코드는 runInTab() 한 함수만 쓴다. `exec`(AI 브라우징 에이전트)는 절대 호출하지 않는다 — repl·browser_profiles 만.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { execFile } from "node:child_process";
import { z } from "zod";
import { env } from "./env";
import type { ErrorCode } from "@/shared/errors";
import { isErrorCode } from "@/shared/errors";
import type { PageJob } from "./aside-types";

/** 사용자 작업 공간: Aside 프로필(+incognito) 하나 */
export type Space = { id: string; profileId?: string | undefined; incognito: boolean };
export type Fail = { error: ErrorCode; detail?: string | undefined };

const MARK = /@@RESULT@@([^\s@]*)@@END@@/g;
const CALL_TIMEOUT = 130_000;

// ── 직렬 대기열: 브라우저 작업은 한 번에 하나씩, 대기 10건 초과면 QUEUE_FULL ──
const QMAX = 10;
type QState = { chain: Promise<unknown>; waiting: number; running: number };
const g = globalThis as unknown as { __bmQueue?: QState; __bmConns?: Map<string, Conn> };
const Q: QState = (g.__bmQueue ??= { chain: Promise.resolve(), waiting: 0, running: 0 });

export function queueLength(): number {
  return Q.waiting + Q.running;
}

function enqueue<T>(job: () => Promise<T>): Promise<T | Fail> {
  if (Q.waiting >= QMAX) return Promise.resolve({ error: "QUEUE_FULL" as const });
  Q.waiting++;
  const p = Q.chain.then(async () => {
    Q.waiting--;
    Q.running++;
    try {
      return await job();
    } finally {
      Q.running--;
    }
  });
  Q.chain = p.catch(() => undefined);
  return p;
}

// ── MCP 연결 ──
type Conn = { key: string; client: Client; closed: boolean };
const conns: Map<string, Conn> = (g.__bmConns ??= new Map());
const connecting = new Map<string, Promise<Conn>>();

const connKey = (s: Space) => `${s.profileId ?? "default"}|${s.incognito ? "incog" : "normal"}`;

function launchIncognito(): void {
  // incognito 는 해당 프로필에 incognito 창이 미리 열려 있어야 한다. 없으면 한 번 열어 본다.
  if (process.platform === "darwin") execFile("open", ["-na", `/Applications/${env.asideApp}.app`, "--args", "--incognito", "about:blank"], () => undefined);
  else if (process.platform === "win32" && process.env.ASIDE_EXE) execFile(process.env.ASIDE_EXE, ["--incognito", "about:blank"], () => undefined);
}

async function openConn(space: Space): Promise<Conn> {
  const key = connKey(space);
  const args = ["mcp"];
  if (space.profileId) args.push("--profile", space.profileId);
  if (space.incognito) args.push("--incognito");
  const transport = new StdioClientTransport({ command: env.asideBin, args, stderr: "ignore" });
  const client = new Client({ name: "skmd-bundle-maker", version: "3.0.0" });
  const conn: Conn = { key, client, closed: false };
  transport.onclose = () => {
    conn.closed = true;
    if (conns.get(key) === conn) conns.delete(key);
  };
  await client.connect(transport);
  conns.set(key, conn);
  return conn;
}

async function getConn(space: Space): Promise<Conn> {
  const key = connKey(space);
  const cur = conns.get(key);
  if (cur && !cur.closed) return cur;
  let p = connecting.get(key);
  if (!p) {
    p = openConn(space).finally(() => connecting.delete(key));
    connecting.set(key, p);
  }
  return p;
}

const toolText = z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })), isError: z.boolean().optional() });

/** MCP repl 도구를 호출해 출력 텍스트를 돌려준다. 연결이 끊겼으면 한 번 재연결한다. */
async function callRepl(space: Space, code: string, title: string): Promise<{ text: string; isError: boolean }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const c = await getConn(space);
      const raw = await c.client.callTool({ name: "repl", arguments: { title, code } }, undefined, { timeout: CALL_TIMEOUT });
      const r = toolText.parse(raw);
      return { text: r.content.map((x) => x.text ?? "").join("\n"), isError: r.isError === true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const cur = conns.get(connKey(space));
      if (cur) { conns.delete(cur.key); void cur.client.close().catch(() => undefined); }
      if (attempt === 0 && /closed|EPIPE|not connected|ECONN|spawn/i.test(msg)) continue;
      throw e;
    }
  }
  throw new Error("MCP 연결 실패");
}

/** 사이트 공용 도우미 (샌드박스 안). 작업 함수는 문자열로 옮겨지므로 바깥 변수 대신 이것과 인자(A)·도우미(H)만 쓴다. */
function prelude(): string {
  return `
  const __name = (f) => f;
  const CMS = ${JSON.stringify(env.cms)}, SK = ${JSON.stringify(env.sk)}, BASE = SK + '/admin/products';
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const until = async (page, fn, arg, n = 60, gap = 300) => { for (let i = 0; i < n; i++) { try { const v = await page.evaluate(fn, arg); if (v) return v; } catch {} await sleep(gap); } return null; };
  const state = async (page, ready) => { for (let i = 0; i < 60; i++) { if (await until(page, () => /로그인이 필요합니다/.test(document.body.innerText), null, 1, 0)) return 'login'; if (await until(page, ready, null, 1)) return 'ok'; } return null; };
  const fail = (st) => ({ error: st === 'login' ? 'SK_LOGIN_REQUIRED' : 'SK_TIMEOUT' });
  const cmsOpen = async (page, url) => { await page.goto(url, { waitUntil: 'domcontentloaded' }); for (let i = 0; i < 40; i++) { if (!page.url().startsWith(CMS + '/')) return 'CMS_LOGIN_REQUIRED'; if (await until(page, () => document.readyState === 'complete' && !!window.jQuery && jQuery.active === 0, null, 1)) return null; } return 'TIMEOUT'; };
`;
}

export type RunOptions<A, R, H> = {
  space: Space;
  /** 처음 열 주소 (대부분 about:blank, 작업 함수가 직접 이동) */
  url: string;
  job: PageJob<A, NoInfer<R>, H>;
  args: A;
  /** 샌드박스에서 H 로 쓰는 도우미 함수들 (toString 으로 옮겨진다) */
  helpers?: H;
  /** 페이지가 돌려준 값의 검증 스키마 */
  schema: z.ZodType<R>;
  title?: string;
  /** 대기열을 거치지 않는다 (이미 대기열 안에서 도는 작업용) */
  direct?: boolean;
};

const failSchema = z.object({ error: z.string(), detail: z.string().optional() });

function helpersSource(h: unknown): string {
  if (!h || typeof h !== "object") return "{}";
  return "{" + Object.entries(h).map(([k, v]) => `${JSON.stringify(k)}: ${String(v)}`).join(",\n") + "}";
}

/** 작업 한 개를 Aside 탭에서 실행한다. 탭은 작업마다 열고 finally 에서 닫는다. 결과는 zod 로 검증한다. */
export async function runInTab<A, R, H = object>(o: RunOptions<A, R, H>): Promise<R | Fail> {
  const exec = async (): Promise<R | Fail> => {
    const argJson = encodeURIComponent(JSON.stringify(o.args ?? null));
    const logDir = JSON.stringify(env.logDir);
    const shot = `try { await fs.mkdir(${logDir}, { recursive: true }); await t.screenshot({ path: ${logDir} + '/fail-' + Date.now() + '.png' }); } catch {}`;
    const code = `await (async () => {${prelude()}
  const A = JSON.parse(decodeURIComponent(${JSON.stringify(argJson)}));
  const H = ${helpersSource(o.helpers)};
  const __f = (${o.job.toString()});
  let t = null, __out;
  try { t = await openTab(${JSON.stringify(o.url)}); __out = await __f(t, A, H); }
  catch (e) { ${shot} __out = { error: 'ASIDE_ERROR', detail: String((e && e.message) || e).slice(0, 200) }; }
  finally { if (t) { try { await closeTab(t); } catch {} } }
  console.log('@@RESULT@@' + encodeURIComponent(JSON.stringify(__out === undefined ? null : __out)) + '@@END@@');
})();`;
    let res: { text: string; isError: boolean };
    try {
      res = await callRepl(o.space, code, o.title ?? "SKMD");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/incognito window/i.test(msg)) { launchIncognito(); return { error: "ASIDE_DOWN", detail: "incognito 창이 없어 새로 열었습니다. 다시 시도해 주세요." }; }
      await appendLog(`ASIDE_FAILED ${msg.replace(/\s+/g, " ").slice(0, 200)}`);
      return { error: "ASIDE_FAILED", detail: msg.slice(0, 120) };
    }
    const text = res.text;
    const m = [...text.matchAll(MARK)].pop();
    if (!m || m[1] === undefined) {
      if (/incognito window/i.test(text)) { launchIncognito(); return { error: "ASIDE_DOWN", detail: "incognito 창이 없어 새로 열었습니다. 다시 시도해 주세요." }; }
      const tail = text.trim().slice(-200);
      await appendLog(`ASIDE_FAILED no-marker ${tail.replace(/\s+/g, " ")}`);
      return { error: "ASIDE_FAILED", detail: tail.slice(-120) };
    }
    let raw: unknown;
    try { raw = JSON.parse(decodeURIComponent(m[1])); } catch { return { error: "ASIDE_FAILED" }; }
    const f = failSchema.safeParse(raw);
    if (f.success && raw && typeof raw === "object" && "error" in raw) {
      const code = normalizeCode(f.data.error);
      return { error: code, detail: f.data.detail };
    }
    const v = o.schema.safeParse(raw);
    if (!v.success) {
      await appendLog(`ASIDE_ERROR schema ${v.error.issues.slice(0, 2).map((i) => i.path.join(".") + ":" + i.message).join("; ").slice(0, 200)}`);
      return { error: "ASIDE_ERROR", detail: "응답 형식이 올바르지 않습니다" };
    }
    return v.data;
  };
  return o.direct ? exec() : enqueue(exec);
}

/** 옛 코드(LOGIN_REQUIRED 등)를 새 코드로 */
function normalizeCode(c: string): ErrorCode {
  if (c === "LOGIN_REQUIRED") return "CMS_LOGIN_REQUIRED";
  return isErrorCode(c) ? c : "ASIDE_ERROR";
}

async function appendLog(line: string): Promise<void> {
  try {
    const fs = await import("node:fs/promises");
    await fs.mkdir(env.logDir, { recursive: true });
    await fs.appendFile(env.logDir + "/aside.log", `${new Date().toISOString()} ${line}\n`);
  } catch { /* 로그 실패는 무시 */ }
}

export function isFail(v: unknown): v is Fail {
  return !!v && typeof v === "object" && "error" in v && typeof (v as { error: unknown }).error === "string";
}

const loginTabSchema = z.object({ id: z.string() });

/**
 * 사용자가 직접 로그인(2차 인증 포함)할 수 있게, 그 사용자 공간에 눈에 보이는 탭을 열고 맨 앞으로 가져온다.
 * 탭은 닫지 않고 남긴다(연결의 REPL 세션이 탭을 붙잡고 있다). 맥은 앱 창도 앞으로 올린다. 윈도우는 README 참고.
 */
export async function openLoginTab(space: Space, url: string): Promise<{ id: string } | Fail> {
  const code = `await (async () => { const t = await openTab(${JSON.stringify(url)}); try { await t.bringToFront(); } catch {} console.log('@@RESULT@@' + encodeURIComponent(JSON.stringify({ id: t.targetId })) + '@@END@@'); })();`;
  const r = await enqueue(async () => {
    try {
      const res = await callRepl(space, code, "로그인 화면 열기");
      const m = [...res.text.matchAll(MARK)].pop();
      if (!m?.[1]) {
        if (/incognito window/i.test(res.text)) { launchIncognito(); return { error: "ASIDE_DOWN" as const, detail: "incognito 창이 없어 새로 열었습니다. 다시 시도해 주세요." }; }
        return { error: "ASIDE_FAILED" as const };
      }
      const v = loginTabSchema.safeParse(JSON.parse(decodeURIComponent(m[1])));
      if (!v.success) return { error: "ASIDE_ERROR" as const };
      activateAside();
      return v.data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/incognito window/i.test(msg)) { launchIncognito(); return { error: "ASIDE_DOWN" as const, detail: "incognito 창이 없어 새로 열었습니다. 다시 시도해 주세요." }; }
      return { error: "ASIDE_FAILED" as const, detail: msg.slice(0, 120) };
    }
  });
  return r;
}

/** Aside 앱 창을 맨 앞으로 (맥: open -a, 윈도우: ASIDE_EXE 를 다시 실행하면 기존 창이 앞으로 온다) */
function activateAside(): void {
  if (process.platform === "darwin") execFile("open", ["-a", env.asideApp], () => undefined);
  else if (process.platform === "win32" && process.env.ASIDE_EXE) execFile(process.env.ASIDE_EXE, [], () => undefined);
}

const pollSchema = z.object({ gone: z.boolean(), url: z.string(), text: z.string() });
export type LoginTabInfo = { gone: boolean; url: string; text: string };

/** 열어 둔 로그인 탭을 읽는다(새 탭을 열지 않아 사용자가 보던 화면을 빼앗지 않는다). close=true 이면 탭을 닫는다. */
export async function inspectLoginTab(space: Space, id: string, close: boolean): Promise<LoginTabInfo | Fail> {
  const code = `await (async () => {
  let t = tabs.find((x) => x.targetId === ${JSON.stringify(id)});
  if (!t) { try { t = await attachBrowserTab(${JSON.stringify(id)}); } catch {} }
  let out = { gone: true, url: '', text: '' };
  if (t) {
    try { out = { gone: false, url: t.url(), text: await t.evaluate(() => (document.body ? document.body.innerText : '').slice(0, 400)) }; } catch {}
    ${close ? "try { await closeTab(t); } catch {}" : ""}
  }
  console.log('@@RESULT@@' + encodeURIComponent(JSON.stringify(out)) + '@@END@@');
})();`;
  return enqueue(async () => {
    try {
      const res = await callRepl(space, code, "로그인 탭 확인");
      const m = [...res.text.matchAll(MARK)].pop();
      if (!m?.[1]) return { error: "ASIDE_FAILED" as const };
      const v = pollSchema.safeParse(JSON.parse(decodeURIComponent(m[1])));
      return v.success ? v.data : { error: "ASIDE_ERROR" as const };
    } catch (e) {
      return { error: "ASIDE_FAILED" as const, detail: (e instanceof Error ? e.message : String(e)).slice(0, 120) };
    }
  });
}
