import "server-only";
// 카탈로그 액션 실행기: 요청한 사용자의 저장 세션(쿠키 + 헤더)으로 서버가 직접 HTTP 요청을 보낸다. 브라우저·Aside 를 쓰지 않는다.
// 쓰기 액션(effect: write)은 confirmed:true 없이는 실행하지 않는다. 쿠키 값·토큰은 어디에도 기록하지 않는다.
import { z } from "zod";
import { env } from "../env";
import { loadStoredState } from "../session-store";
import type { Fail } from "../aside";
import { getAction } from "./loader";
import type { Action, RespShape } from "./schema";

export type RunOpts = { confirmed?: boolean; timeoutMs?: number };
type Params = Record<string, string | number | boolean | undefined>;

const PH = /^\{(\w+)(\?)?:(int|string)\}$/;

/** 자리표시자를 채운다. 필수 값이 없거나 형이 틀리면 null. 선택 값이 없으면 그 항목을 뺀다. */
export function fill(tpl: Record<string, string | number | boolean> | undefined, params: Params): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tpl ?? {})) {
    const m = typeof v === "string" ? PH.exec(v) : null;
    if (!m) { out[k] = String(v); continue; }
    const val = params[m[1] as string];
    if (val === undefined || val === "") { if (m[2]) continue; if (val === undefined) return null; out[k] = ""; continue; }
    if (m[3] === "int" && !Number.isInteger(Number(val))) return null;
    out[k] = String(val);
  }
  return out;
}

function compile(s: RespShape): z.ZodType {
  if (s === "any") return z.unknown();
  if (s === "string") return z.string();
  if (s === "number") return z.number();
  if (s === "boolean") return z.boolean();
  if (Array.isArray(s)) return z.array(compile(s[0] as RespShape));
  return z.object(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, compile(v)]))).passthrough();
}

const siteBase = (a: Action) => (a.site === "cms" ? env.cms : env.sk);

function cookieHeader(key: string, a: Action): string | null {
  const st = loadStoredState(key, a.site);
  if (!st) return null;
  const host = new URL(siteBase(a)).hostname;
  const list = st.cookies.filter((c) => { const d = c.domain.replace(/^\./, ""); return (host === d || host.endsWith("." + d)) && (c.expires <= 0 || c.expires * 1000 > Date.now()); });
  return list.length ? list.map((c) => `${c.name}=${c.value}`).join("; ") : null;
}

const LOGIN_CODE = { cms: "CMS_LOGIN_REQUIRED", sk: "SK_LOGIN_REQUIRED" } as const;

/** 액션 하나 실행. 성공하면 json(또는 text/html 문자열), 실패하면 Fail. */
export async function runAction(key: string, id: string, params: Params = {}, opts: RunOpts = {}): Promise<unknown | Fail> {
  const a = getAction(id);
  if (a.exec !== "http") return { error: "BAD_REQUEST", detail: `${id} 는 HTTP 로 실행하는 액션이 아닙니다` };
  if (a.effect === "write" && opts.confirmed !== true) return { error: "FORBIDDEN", detail: "쓰기 액션은 사람의 확인 없이 실행하지 않습니다" };
  const query = fill(a.request.query, params), body = fill(a.request.body, params);
  if (!query || !body) return { error: "BAD_REQUEST", detail: `${id}: 필요한 값이 없거나 형이 틀립니다` };
  const cookie = a.auth.cookies === "session" ? cookieHeader(key, a) : "";
  if (cookie === null) return { error: LOGIN_CODE[a.site] };
  const url = siteBase(a) + a.request.path + (Object.keys(query).length ? "?" + new URLSearchParams(query).toString() : "");
  const headers: Record<string, string> = { ...(cookie ? { Cookie: cookie } : {}), ...(a.auth.headers ?? {}) };
  let init: RequestInit = { method: a.request.method, headers, redirect: "manual", signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000) };
  if (a.request.method !== "GET" && Object.keys(body).length) {
    if (a.request.bodyFormat === "json") init = { ...init, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) };
    else init = { ...init, headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" }, body: new URLSearchParams(body).toString() };
  }
  let res: Response;
  try { res = await fetch(url, init); } catch { return { error: "BROWSER", detail: "요청 실패" }; }
  if (res.status >= 300 && res.status < 400) return { error: LOGIN_CODE[a.site] }; // 로그인 화면으로 이동
  if (res.status === 401 || res.status === 403) return { error: LOGIN_CODE[a.site] };
  if (!res.ok) return { error: "CMS_ERROR", detail: `HTTP ${res.status}` };
  if (a.response.format !== "json") return res.text();
  if (!(res.headers.get("content-type") ?? "").includes("json")) return { error: LOGIN_CODE[a.site] }; // JSON 대신 로그인 화면 등
  let j: unknown;
  try { j = await res.json(); } catch { return { error: "CMS_ERROR", detail: "JSON 해석 실패" }; }
  if (a.response.schema) {
    const v = compile(a.response.schema).safeParse(j);
    if (!v.success) return { error: "CMS_ERROR", detail: `${id}: 응답 모양이 카탈로그와 다릅니다` };
  }
  return j;
}
