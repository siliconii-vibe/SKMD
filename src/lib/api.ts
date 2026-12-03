// 브라우저 쪽에서 서버를 부르는 타입 붙은 함수들. 화면은 여기 있는 함수로만 서버를 부른다.
import { errorMessage, isErrorCode, type ErrorCode } from "@/shared/errors";
import type {
  BoardJobState, BrandsResponse, JobView, CmpsResponse, CostsResponse, DetailResponse, MarginManyResponse, MarginResponse, ProductsResponse, PromoResponse, SetJobState,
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
type AsideStatus = { state: "ok" | "login" | "down"; account?: string; detail: string };
export type LoginStatus = { aside: AsideStatus; cms: SiteLoginState; sk: SiteLoginState; at: number; busy: boolean };

export const getLoginStatus = (fresh = false) => request<LoginStatus>(`/api/status?${q({ fresh })}`);
/** 서버 PC 의 Aside 앱을 켠다(이미 켜져 있으면 앞으로 가져온다). 계정 로그인은 하지 않는다. */
export const launchAside = () => request<{ launched: true }>("/api/aside/launch", { method: "POST", headers: LOCAL });
export const getConfig = () => request<{ registrant: string }>("/api/config");
/** 그 사이트의 로그인 화면을 서버 PC 의 Aside 창에 눈에 보이게 연다. 비밀번호·2차 인증은 운영자가 그 창에서 직접 한다. */
export const startLogin = (site: "cms" | "sk") => request<{ started: true }>(`/api/login/${site}`, { method: "POST", headers: LOCAL });
/** 그 사이트의 로그인 여부만 다시 확인 */
export const pollLogin = (site: "cms" | "sk") => request<{ state: SiteLoginState }>(`/api/login/${site}`);

export const getProducts = (registrant: string, page: number, o: { refresh?: boolean; more?: boolean } = {}) =>
  request<ProductsResponse>(`/api/products?${q({ registrant, page, refresh: o.refresh, more: o.more })}`);
export const getDetail = (cd: string) => request<DetailResponse>(`/api/detail?${q({ prod_cd: cd })}`);
export const getCmps = (cd: string) => request<CmpsResponse>(`/api/cmps?${q({ prod_cd: cd })}`);
export const getMargin = (cd: string) => request<MarginResponse>(`/api/margin?${q({ prod_cd: cd })}`);
export const getMarginMany = (codes: string[]) => request<MarginManyResponse>(`/api/margin?${q({ codes: codes.join(",") })}`);
export const getCosts = (codes: string[]) => request<CostsResponse>(`/api/costs?${q({ codes: codes.join(",") })}`);
export const getBrands = (query: string) => request<BrandsResponse>(`/api/brands?${q({ q: query })}`);
export const startSetJob = (o: { onSale: "true" | "false" | "all"; brand?: string }) =>
  request<{ started: true }>(`/api/setjob?${q({ onsale: o.onSale, brand_nm: o.brand })}`, { method: "POST", headers: LOCAL });
export const getSetJob = () => request<SetJobState>("/api/setjob");
/** 번들 현황판: 단일 상품코드가 들어간 어드민 번들상품 조회를 시작(읽기 전용)하고 진행·결과를 폴링한다 */
export const startBoardJob = (code: string) => request<{ started: true }>(`/api/boardjob?${q({ code })}`, { method: "POST", headers: LOCAL });
export const getBoardJob = () => request<BoardJobState>("/api/boardjob");
export const listJobs = () => request<{ jobs: JobView[] }>("/api/jobs");
/** 번들 미리보기(submit=false) 또는 실제 등록(submit=true)을 백그라운드 작업으로 시작한다. 등록은 성공한 미리보기 작업(previewId)과 확인창 확인이 있어야 서버가 받는다. */
export const startBundleJob = (cd: string, o: { submit: false } | { submit: true; previewId: string } | { submit: true; noConfirm: true }) =>
  request<{ job: JobView }>(`/api/jobs?${q({ kind: "bundle", prod_cd: cd, submit: o.submit, ...(o.submit ? ("noConfirm" in o ? { noconfirm: true } : { preview: o.previewId, confirm: true }) : {}) })}`, { method: "POST", headers: LOCAL });
export const jobThumbUrl = (id: string) => `/api/jobs/thumb?${q({ id })}`;
export const dismissJob = (id: string) => request<{ ok: true }>(`/api/jobs?${q({ id })}`, { method: "DELETE", headers: LOCAL });
export const fillPromo = (cd: string, price: number) => request<PromoResponse>(`/api/promo?${q({ prod_cd: cd, price })}`, { method: "POST", headers: LOCAL });
