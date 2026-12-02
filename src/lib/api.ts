// 브라우저 쪽에서 서버를 부르는 타입 붙은 함수들. 화면은 여기 있는 함수로만 서버를 부른다.
import { errorMessage, isErrorCode, type ErrorCode } from "@/shared/errors";
import type {
  BrandsResponse, JobView, CmpsResponse, CostsResponse, DetailResponse, MarginResponse, ProductsResponse, PromoResponse, SetJobState,
} from "@/shared/types";

export class ApiError extends Error {
  constructor(public readonly code: ErrorCode | "DOWN", message: string) {
    super(message);
  }
}

// 요청 수에 물려 상단 진행바가 자동으로 돈다 (화면마다 배선하지 않는다)
type Listener = (n: number) => void;
let pending = 0;
const listeners = new Set<Listener>();
export function subscribePending(l: Listener): () => void {
  listeners.add(l);
  l(pending);
  return () => { listeners.delete(l); };
}
const bump = (d: number) => { pending += d; listeners.forEach((l) => l(pending)); };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  bump(1);
  try {
    let res: Response;
    try {
      res = await fetch(url, { cache: "no-store", ...init });
    } catch {
      throw new ApiError("DOWN", "서버에 연결할 수 없습니다.");
    }
    let body: unknown;
    try { body = await res.json(); } catch { throw new ApiError("DOWN", "서버에 연결할 수 없습니다."); }
    if (body && typeof body === "object" && "error" in body) {
      const b = body as { error: unknown; detail?: unknown };
      const code = isErrorCode(b.error) ? b.error : undefined;
      throw new ApiError(code ?? "BROWSER", errorMessage(typeof b.error === "string" ? b.error : undefined, typeof b.detail === "string" ? b.detail : undefined));
    }
    return body as T;
  } finally {
    bump(-1);
  }
}

const LOCAL = { "X-Local": "1" };
const q = (o: Record<string, string | number | boolean | undefined>) =>
  Object.entries(o).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => `${k}=${encodeURIComponent(v === true ? "1" : String(v))}`).join("&");

export type SiteLoginState = "ok" | "login" | "error" | "check";
export type LoginStatus = {
  cms: SiteLoginState; sk: SiteLoginState; cmsUser?: string | null; skUser?: string | null; at: number;
  aside: { ok: boolean; code: ErrorCode | null; detail: string | null; account: string | null };
  handoff?: { cms: { ok: boolean; note: string } | null; sk: { ok: boolean; note: string } | null };
  http?: { cms: { ok: boolean; note: string } | null; sk: { ok: boolean; note: string } | null };
};

export const getLoginStatus = () => request<LoginStatus>("/api/login/status");
export const getConfig = () => request<{ registrant: string }>("/api/config");
export const logoutSite = (site: "cms" | "sk") => request<{ ok: true }>(`/api/logout?${q({ site })}`, { method: "POST", headers: LOCAL });
/** 로그인 탭을 Aside 에 열어 맨 앞으로 가져온다. 비밀번호·2차 인증은 사용자가 그 탭에서 직접 한다. */
export const startLogin = (site: "cms" | "sk") => request<{ started: true }>(`/api/login/${site}`, { method: "POST", headers: LOCAL });
export type LoginWaitState = "waiting" | "ok" | "timeout" | "closed" | "none";
export const pollLogin = (site: "cms" | "sk") => request<{ state: LoginWaitState }>(`/api/login/wait?${q({ site })}`);
export const cancelLogin = (site: "cms" | "sk") => request<{ ok: true }>(`/api/login/cancel?${q({ site })}`, { method: "POST", headers: LOCAL });

export const getProducts = (registrant: string, page: number, o: { refresh?: boolean; more?: boolean } = {}) =>
  request<ProductsResponse>(`/api/products?${q({ registrant, page, refresh: o.refresh, more: o.more })}`);
export const getDetail = (cd: string) => request<DetailResponse>(`/api/detail?${q({ prod_cd: cd })}`);
export const getCmps = (cd: string) => request<CmpsResponse>(`/api/cmps?${q({ prod_cd: cd })}`);
export const getMargin = (cd: string) => request<MarginResponse>(`/api/margin?${q({ prod_cd: cd })}`);
export const getCosts = (codes: string[]) => request<CostsResponse>(`/api/costs?${q({ codes: codes.join(",") })}`);
export const getBrands = (query: string) => request<BrandsResponse>(`/api/brands?${q({ q: query })}`);
export const startSetJob = (o: { onSale: "true" | "false" | "all"; brand?: string }) =>
  request<{ started: true }>(`/api/setjob?${q({ onsale: o.onSale, brand_nm: o.brand })}`, { method: "POST", headers: LOCAL });
export const getSetJob = () => request<SetJobState>("/api/setjob");
export const listJobs = () => request<{ jobs: JobView[] }>("/api/jobs");
/** 번들 시험 입력(submit=false) 또는 실제 등록(submit=true: 사람이 확인창에서 누른 경우에만)을 백그라운드 작업으로 시작한다 */
export const startBundleJob = (cd: string, o: { submit: boolean }) => request<{ job: JobView }>(`/api/jobs?${q({ kind: "bundle", prod_cd: cd, submit: o.submit })}`, { method: "POST", headers: LOCAL });
export const dismissJob = (id: string) => request<{ ok: true }>(`/api/jobs?${q({ id })}`, { method: "DELETE", headers: LOCAL });
export const fillPromo = (cd: string, price: number) => request<PromoResponse>(`/api/promo?${q({ prod_cd: cd, price })}`, { method: "POST", headers: LOCAL });
const thumbUrl = (cd: string) => `/api/thumb?${q({ prod_cd: cd })}`;

/** 썸네일(webp) 가져오기: 미리보기용 blob URL 과 X-Margin */
export async function getThumb(cd: string): Promise<{ url: string; margin: number | null }> {
  bump(1);
  try {
    const res = await fetch(thumbUrl(cd), { cache: "no-store" });
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/")) {
      let code: string | undefined; let detail: string | undefined;
      try { const b = (await res.json()) as { error?: string; detail?: string }; code = b.error; detail = b.detail; } catch { /* 본문 없음 */ }
      throw new ApiError(isErrorCode(code) ? code : "BROWSER", errorMessage(code, detail));
    }
    const m = res.headers.get("X-Margin");
    return { url: URL.createObjectURL(await res.blob()), margin: m === null ? null : Number(m) };
  } finally {
    bump(-1);
  }
}
