"use client";
import * as React from "react";
import { cancelLogin, getLoginStatus, logoutSite, pollLogin, startLogin, type LoginStatus } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import type { ErrorCode } from "@/shared/errors";
import { ERR } from "@/shared/errors";

// 로그인 체크리스트의 상태를 화면 전체가 공유한다. 화면 진입 시·탭으로 돌아올 때·[다시 확인]으로 갱신한다.
// 서버가 15초 보관하므로 자주 불러도 Aside 탭을 매번 열지 않는다.
type Ctx = {
  status: LoginStatus | null;
  checking: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** 필요한 로그인이 안 돼 있으면 이유 문구, 괜찮으면 null (버튼 잠금용) */
  lockFor: (sites: ("cms" | "sk")[]) => string | null;
  /** 로그인 창을 열어 두고 확인하는 중인 사이트 (화면을 옮겨 다녀도 이어진다) */
  waiting: { cms: boolean; sk: boolean };
  /** 로그인 탭이 열려 사용자의 로그인을 기다리는 중 / 로그아웃 처리 중 */
  busy: { cms: "start" | "logout" | null; sk: "start" | "logout" | null };
  login: (site: "cms" | "sk") => Promise<void>;
  cancel: (site: "cms" | "sk") => Promise<void>;
  logout: (site: "cms" | "sk") => Promise<void>;
};
const POLL_MS = 3000;
const WAIT_MAX_MS = 5 * 60_000;
const SITE_NAME = { cms: "CMS", sk: "스타일코리안 어드민" } as const;
const SessionCtx = React.createContext<Ctx>({ status: null, checking: false, error: null, refresh: async () => undefined, lockFor: () => null, waiting: { cms: false, sk: false }, busy: { cms: null, sk: null }, login: async () => undefined, cancel: async () => undefined, logout: async () => undefined });
export const useSession = (): Ctx => React.useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<LoginStatus | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const busy = React.useRef(false);
  const { toast } = useToast();
  const [waiting, setWaiting] = React.useState({ cms: false, sk: false });
  const [act, setAct] = React.useState<{ cms: "start" | "logout" | null; sk: "start" | "logout" | null }>({ cms: null, sk: null });
  const alive = React.useRef({ cms: false, sk: false });

  const refresh = React.useCallback(async () => {
    if (busy.current) return;
    busy.current = true; setChecking(true);
    try { setStatus(await getLoginStatus()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "확인하지 못했습니다."); }
    finally { busy.current = false; setChecking(false); }
  }, []);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    const vis = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", vis);
    const iv = setInterval(() => { if (!document.hidden) void refresh(); }, 60_000); // Aside 감시 주기와 같다
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", vis); clearInterval(iv); };
  }, [refresh]);

  const lockFor = React.useCallback((sites: ("cms" | "sk")[]): string | null => {
    if (!status) return error ? "서버 상태를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." : "로그인 상태를 확인하는 중입니다.";
    if (!status.aside.ok) return ERR[(status.aside.code ?? "ASIDE_DOWN") as ErrorCode];
    for (const s of sites) {
      if (status[s] !== "ok") return s === "cms" ? ERR.CMS_LOGIN_REQUIRED : ERR.SK_LOGIN_REQUIRED;
    }
    return null;
  }, [status, error]);

  const setW = (site: "cms" | "sk", v: boolean) => { alive.current[site] = v; setWaiting((w) => ({ ...w, [site]: v })); };
  const setA = (site: "cms" | "sk", v: "start" | "logout" | null) => setAct((a) => ({ ...a, [site]: v }));

  // 비밀번호·2차 인증은 열린 Aside 탭에서 사용자가 직접 한다. 여기서는 3초마다(최대 5분) 로그인 여부만 확인한다.
  const login = React.useCallback(async (site: "cms" | "sk") => {
    setA(site, "start");
    try { await startLogin(site); } catch (e) { setA(site, null); toast(e instanceof Error ? e.message : "로그인 화면을 열지 못했습니다.", "error"); return; }
    setA(site, null); setW(site, true);
    toast(`서버 PC의 Aside에 ${SITE_NAME[site]} 로그인 화면을 열었습니다. 그 창에서 직접 로그인(2차 인증 포함)해 주세요.`, "info", { title: "브라우저에서 로그인", ms: 9000 });
    const t0 = Date.now();
    while (alive.current[site] && Date.now() - t0 < WAIT_MAX_MS + POLL_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (!alive.current[site]) return;
      try {
        const r = await pollLogin(site);
        if (r.state === "waiting") continue;
        setW(site, false);
        if (r.state === "ok") { toast(`${SITE_NAME[site]}에 로그인했습니다.`, "success"); await refresh(); }
        else if (r.state === "timeout") toast("5분 안에 로그인이 확인되지 않아 로그인 창을 닫았습니다. 다시 시도해 주세요.", "error");
        else if (r.state === "closed") toast("로그인 창이 닫혀 로그인을 중단했습니다.", "info");
        return;
      } catch (e) { setW(site, false); toast(e instanceof Error ? e.message : "로그인을 확인하지 못했습니다.", "error"); return; }
    }
  }, [toast, refresh]);
  const cancel = React.useCallback(async (site: "cms" | "sk") => {
    setW(site, false);
    try { await cancelLogin(site); toast(`${SITE_NAME[site]} 로그인을 취소하고 로그인 창을 닫았습니다.`, "info"); } catch (e) { toast(e instanceof Error ? e.message : "취소하지 못했습니다.", "error"); }
  }, [toast]);
  const logout = React.useCallback(async (site: "cms" | "sk") => {
    setA(site, "logout");
    try { await logoutSite(site); toast(`${SITE_NAME[site]}에서 로그아웃했습니다.`, "success"); await refresh(); } catch (e) { toast(e instanceof Error ? e.message : "로그아웃하지 못했습니다.", "error"); } finally { setA(site, null); }
  }, [toast, refresh]);

  const value = React.useMemo(() => ({ status, checking, error, refresh, lockFor, waiting, busy: act, login, cancel, logout }), [status, checking, error, refresh, lockFor, waiting, act, login, cancel, logout]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
