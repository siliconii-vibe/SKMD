import "server-only";
// 저장한 세션(쿠키)으로 서버가 직접 CMS JSON 엔드포인트를 부른다 (브라우저 없이 빠르게).
// 응답이 JSON 이 아니거나 로그인 화면이면 null 을 돌려주고, 부른 쪽은 기존 Aside 페이지 방식으로 대체한다 → 결과는 이전과 같다.
import { env } from "./env";
import { loadState } from "./session-store";
import type { Site, Slot } from "./session";

const counts = ((globalThis as unknown as { __bmHttp?: Record<string, { http: number; fallback: number }> }).__bmHttp ??= {});
const bump = (name: string, ok: boolean) => { const c = (counts[name] ??= { http: 0, fallback: 0 }); if (ok) c.http++; else c.fallback++; };

function cookieHeader(slotId: string, site: Site): string | null {
  const host = new URL(site === "cms" ? env.cms : env.sk).hostname;
  const list = loadState(slotId, site)?.filter((c) => { const d = c.domain.replace(/^\./, ""); return (host === d || host.endsWith("." + d)) && (c.expires <= 0 || c.expires * 1000 > Date.now()); });
  return list?.length ? list.map((c) => `${c.name}=${c.value}`).join("; ") : null;
}

/** CMS 의 jQuery GET ajax 와 같은 요청(쿼리 문자열 + XHR 헤더). 성공하면 JSON, 아니면 null. 쿠키 값은 어디에도 기록하지 않는다. */
export async function cmsGetJson(slot: Slot, name: string, path: string, params: Record<string, string>): Promise<unknown | null> {
  const cookie = cookieHeader(slot.key, "cms");
  if (!cookie) { bump(name, false); return null; }
  try {
    const res = await fetch(env.cms + path + "?" + new URLSearchParams(params).toString(), {
      headers: { Cookie: cookie, "X-Requested-With": "XMLHttpRequest", Accept: "application/json, text/javascript, */*; q=0.01", Referer: env.cms + "/Code/ProdList" },
      redirect: "manual", signal: AbortSignal.timeout(20_000),
    });
    if (res.status !== 200 || !(res.headers.get("content-type") ?? "").includes("json")) { bump(name, false); return null; }
    const j: unknown = await res.json();
    bump(name, true);
    return j;
  } catch { bump(name, false); return null; }
}

/** 저장한 세션이 아직 유효한가 (서버 HTTP 요청으로 확인). 'login' 이면 저장된 세션이 없거나 만료. */
export async function probeHttp(slot: Slot, site: Site): Promise<{ state: "ok" | "login" | "error"; note: string }> {
  const cookie = cookieHeader(slot.key, site);
  if (!cookie) return { state: "login", note: "저장된 세션 없음" };
  try {
    if (site === "cms") {
      const j = await cmsGetJson(slot, "probe", "/Sys/GetList", { sp_name: "USP_PROD", sp_mode: "R07", prod_cd: "__probe__" });
      return j && typeof j === "object" && "err" in j ? { state: "ok", note: "CMS JSON 엔드포인트가 저장한 세션으로 응답" } : { state: "login", note: "CMS 가 JSON 대신 다른 응답(로그인 화면 등)을 돌려줌" };
    }
    const res = await fetch(env.sk + "/admin/products", { headers: { Cookie: cookie }, redirect: "manual", signal: AbortSignal.timeout(20_000) });
    const html = res.status === 200 ? await res.text() : "";
    if (res.status === 200) return /로그인이 필요합니다/.test(html) ? { state: "login", note: "로그인이 필요하다는 응답" } : { state: "ok", note: "어드민 페이지가 저장한 세션으로 열림" };
    return res.status >= 300 && res.status < 400 ? { state: "login", note: `로그인 화면으로 이동(${res.status})` } : { state: "error", note: `HTTP ${res.status}` };
  } catch { return { state: "error", note: "요청 실패" }; }
}
