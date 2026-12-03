import "server-only";
// Aside 연결 — 운영자 모드: 서버 PC 운영자가 Aside(앱·계정)에 로그인해 두고, 같은 Aside 기본 공간(프로필)의 CMS·스타일코리안 로그인으로
// 조회·시험 입력·등록을 모두 한다. 연결 방식: `aside mcp`(stdio MCP 서버)에 @modelcontextprotocol/sdk 클라이언트로 상시 연결한다.
// 연결 1개를 열어 두고 재사용하며, 끊기면 다음 호출에서 자동 재연결한다. 작업은 직렬 대기열로 한 번에 하나씩 돈다.
// 나머지 코드는 runInTab() 한 함수만 쓴다. `exec`(AI 브라우징 에이전트)는 절대 호출하지 않는다 — repl 만.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { z } from "zod";
import { asideCommand } from "./aside-cli";
import { env } from "./env";
import type { ErrorCode } from "@/shared/errors";
import { isErrorCode } from "@/shared/errors";
import type { PageJob } from "./aside-types";

export type Fail = { error: ErrorCode; detail?: string | undefined };

const MARK = /@@RESULT@@([^\s@]*)@@END@@/g;
const CALL_TIMEOUT = 130_000;

// ── 직렬 대기열: 브라우저 작업은 한 번에 하나씩, 대기 10건 초과면 QUEUE_FULL ──
const QMAX = 10;
type QState = { chain: Promise<unknown>; waiting: number; running: number };
const g = globalThis as unknown as { __bmQueue?: QState; __bmConn?: { conn?: Conn | undefined } };
const Q: QState = (g.__bmQueue ??= { chain: Promise.resolve(), waiting: 0, running: 0 });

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

// ── MCP 연결 (운영자의 Aside 기본 프로필 하나) ──
type Conn = { client: Client; closed: boolean };
const holder = (g.__bmConn ??= {});
let connecting: Promise<Conn> | null = null;

/** 대기열이 일하는 중인가 (상태 확인이 긴 작업 뒤에서 기다리지 않도록 호출부가 본다) */
export const isBusy = (): boolean => Q.running > 0;

async function openConn(): Promise<Conn> {
  const args = ["mcp"];
  if (env.asideProfile) args.push("--profile", env.asideProfile);
  const cmd = asideCommand(args);
  const transport = new StdioClientTransport({ command: cmd.command, args: cmd.args, stderr: "ignore" });
  const client = new Client({ name: "skmd-bundle-maker", version: "4.0.0" });
  const conn: Conn = { client, closed: false };
  transport.onclose = () => {
    conn.closed = true;
    if (holder.conn === conn) holder.conn = undefined;
  };
  await client.connect(transport);
  holder.conn = conn;
  return conn;
}

async function getConn(): Promise<Conn> {
  const cur = holder.conn;
  if (cur && !cur.closed) return cur;
  connecting ??= openConn().finally(() => { connecting = null; });
  return connecting;
}

const toolText = z.object({ content: z.array(z.object({ type: z.string(), text: z.string().optional() })), isError: z.boolean().optional() });

/** MCP repl 도구를 호출해 출력 텍스트를 돌려준다. 연결이 끊겼으면 한 번 재연결한다. */
async function callRepl(code: string, title: string): Promise<{ text: string; isError: boolean }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const c = await getConn();
      const raw = await c.client.callTool({ name: "repl", arguments: { title, code } }, undefined, { timeout: CALL_TIMEOUT });
      const r = toolText.parse(raw);
      return { text: r.content.map((x) => x.text ?? "").join("\n"), isError: r.isError === true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const cur = holder.conn;
      if (cur) { holder.conn = undefined; void cur.client.close().catch(() => undefined); }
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
  // API 전용 탭: 사이트마다 하나를 열어 두고 다음 작업에서도 다시 쓴다 (화면을 그리지 않고 같은 출처에서 fetch 만 한다)
  const apiTab = async (origin, path) => { const m = (globalThis.__skmdApi ??= {}); const x = m[origin]; if (x) { try { if (x.url().startsWith(origin)) { await x.evaluate(() => 1); return x; } } catch {} m[origin] = null; } const n = await openTab(origin + path); m[origin] = n; return n; };
  const cmsOpen = async (page, url) => { await page.goto(url, { waitUntil: 'domcontentloaded' }); for (let i = 0; i < 40; i++) { if (!page.url().startsWith(CMS + '/')) return 'CMS_LOGIN_REQUIRED'; if (await until(page, () => document.readyState === 'complete' && !!window.jQuery && jQuery.active === 0, null, 1)) return null; } return 'TIMEOUT'; };
`;
}

export type RunOptions<A, R, H> = {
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
  /** 작업용 탭을 열지 않는다 (작업 함수가 apiTab 으로 API 전용 탭만 쓴다. t 는 쓰지 않는다) */
  noTab?: boolean;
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
  try { ${o.noTab ? "" : `t = await openTab(${JSON.stringify(o.url)}); ${env.asideVisible ? "try { await t.bringToFront(); } catch {}" : ""} `}__out = await __f(t, A, H); }
  catch (e) { ${shot} __out = { error: 'ASIDE_ERROR', detail: String((e && e.message) || e).slice(0, 200) }; }
  finally { ${env.asideVisible ? "" : "if (t) { try { await closeTab(t); } catch {} }"} }
  console.log('@@RESULT@@' + encodeURIComponent(JSON.stringify(__out === undefined ? null : __out)) + '@@END@@');
})();`;
    let res: { text: string; isError: boolean };
    try {
      res = await callRepl(code, o.title ?? "SK MD 업무포털");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await appendLog(`ASIDE_FAILED ${msg.replace(/\s+/g, " ").slice(0, 200)}`);
      return { error: "ASIDE_FAILED", detail: msg.slice(0, 120) };
    }
    const text = res.text;
    const m = [...text.matchAll(MARK)].pop();
    if (!m || m[1] === undefined) {
      const tail = text.trim().slice(-200);
      await appendLog(`ASIDE_FAILED no-marker ${tail.replace(/\s+/g, " ")}`);
      return { error: "ASIDE_FAILED", detail: tail.slice(-120) };
    }
    let raw: unknown;
    try { raw = JSON.parse(decodeURIComponent(m[1])); } catch { return { error: "ASIDE_FAILED" }; }
    const f = failSchema.safeParse(raw);
    if (f.success && raw && typeof raw === "object" && "error" in raw) {
      const code = isErrorCode(f.data.error) ? f.data.error : "ASIDE_ERROR";
      if (code === "ASIDE_ERROR") await appendLog(`ASIDE_ERROR ${o.title ?? ""} ${(f.data.detail ?? "").replace(/\s+/g, " ").slice(0, 200)}`);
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
