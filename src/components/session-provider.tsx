"use client";
import * as React from "react";
import { getLoginStatus, type LoginStatus } from "@/lib/api";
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
};
const SessionCtx = React.createContext<Ctx>({ status: null, checking: false, error: null, refresh: async () => undefined, lockFor: () => null });
export const useSession = (): Ctx => React.useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<LoginStatus | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const busy = React.useRef(false);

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

  const value = React.useMemo(() => ({ status, checking, error, refresh, lockFor }), [status, checking, error, refresh, lockFor]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
