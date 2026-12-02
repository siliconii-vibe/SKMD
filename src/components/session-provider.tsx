"use client";
import * as React from "react";
import { getLoginStatus, launchAside, pollLogin, startLogin, type LoginStatus } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { ERR } from "@/shared/errors";

// Aside · CMS · 스타일코리안 로그인 상태를 화면 전체가 공유한다. 화면 진입 시·탭으로 돌아올 때·[다시 확인]·1분마다 갱신한다.
// 서버가 15초 보관하고, 작업이 도는 중에는 새 탭을 열지 않으므로 자주 불러도 괜찮다.
type Site = "cms" | "sk";
type Ctx = {
  status: LoginStatus | null;
  checking: boolean;
  error: string | null;
  refresh: (fresh?: boolean) => Promise<void>;
  /** 필요한 로그인이 안 돼 있으면 이유 문구, 괜찮으면 null (버튼 잠금용) */
  lockFor: (sites: Site[]) => string | null;
  /** 로그인 창을 열어 두고 확인하는 중인 사이트 (화면을 옮겨 다녀도 이어진다) */
  waiting: { cms: boolean; sk: boolean };
  /** 로그인 창을 여는 중 */
  busy: { cms: boolean; sk: boolean };
  login: (site: Site) => Promise<void>;
  cancel: (site: Site) => void;
  /** Aside 앱을 켜는 중(꺼짐 → 정상이 될 때까지 확인) */
  asideStarting: boolean;
  /** 서버 PC 의 Aside 앱을 켠다. 계정 로그인 필요 상태에서는 앱을 앞으로 가져오기만 한다. */
  startAside: () => Promise<void>;
};
const POLL_MS = 3000;
const WAIT_MAX_MS = 5 * 60_000;
const ASIDE_WAIT_MAX_MS = 60_000;
const SITE_NAME = { cms: "CMS", sk: "스타일코리안 어드민" } as const;
const SessionCtx = React.createContext<Ctx>({ status: null, checking: false, error: null, refresh: async () => undefined, lockFor: () => null, waiting: { cms: false, sk: false }, busy: { cms: false, sk: false }, login: async () => undefined, cancel: () => undefined, asideStarting: false, startAside: async () => undefined });
export const useSession = (): Ctx => React.useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<LoginStatus | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const busy = React.useRef(false);
  const { toast } = useToast();
  const [waiting, setWaiting] = React.useState({ cms: false, sk: false });
  const [act, setAct] = React.useState({ cms: false, sk: false });
  const alive = React.useRef({ cms: false, sk: false });
  const [asideStarting, setAsideStarting] = React.useState(false);
  const starting = React.useRef(false);

  const refresh = React.useCallback(async (fresh = false) => {
    if (busy.current) return;
    busy.current = true; setChecking(true);
    try { setStatus(await getLoginStatus(fresh)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "확인하지 못했습니다."); }
    finally { busy.current = false; setChecking(false); }
  }, []);

  React.useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    const vis = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", vis);
    const iv = setInterval(() => { if (!document.hidden) void refresh(); }, 60_000);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", vis); clearInterval(iv); };
  }, [refresh]);

  const lockFor = React.useCallback((sites: ("cms" | "sk")[]): string | null => {
    if (!status) return error ? "서버 상태를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." : "로그인 상태를 확인하는 중입니다.";
    if (status.aside.state === "login") return ERR.ASIDE_LOGIN_REQUIRED;
    if (status.aside.state === "down") return ERR.ASIDE_DOWN;
    for (const s of sites) {
      if (status[s] !== "ok") return s === "cms" ? ERR.CMS_LOGIN_REQUIRED : ERR.SK_LOGIN_REQUIRED;
    }
    return null;
  }, [status, error]);

  const setW = (site: Site, v: boolean) => { alive.current[site] = v; setWaiting((w) => ({ ...w, [site]: v })); };
  const setA = (site: Site, v: boolean) => setAct((a) => ({ ...a, [site]: v }));

  // 비밀번호·2차 인증은 서버 PC 의 Aside 창에서 운영자가 직접 한다. 여기서는 3초마다(최대 5분) 로그인 여부만 확인한다.
  const login = React.useCallback(async (site: Site) => {
    setA(site, true);
    try { await startLogin(site); } catch (e) { setA(site, false); toast(e instanceof Error ? e.message : "로그인 화면을 열지 못했습니다.", "error"); return; }
    setA(site, false); setW(site, true);
    toast(`서버 PC의 Aside에 ${SITE_NAME[site]} 로그인 화면을 열었습니다. 그 창에서 직접 로그인(2차 인증 포함)해 주세요.`, "info", { title: "Aside에서 로그인", ms: 9000 });
    const t0 = Date.now();
    while (alive.current[site] && Date.now() - t0 < WAIT_MAX_MS) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (!alive.current[site]) return;
      try {
        const r = await pollLogin(site);
        if (r.state === "ok") { setW(site, false); toast(`${SITE_NAME[site]}에 로그인했습니다.`, "success"); await refresh(true); return; }
      } catch (e) { setW(site, false); toast(e instanceof Error ? e.message : "로그인을 확인하지 못했습니다.", "error"); return; }
    }
    if (alive.current[site]) { setW(site, false); toast("5분 안에 로그인이 확인되지 않았습니다. 칩을 눌러 다시 시도해 주세요.", "error"); }
  }, [toast, refresh]);
  const cancel = React.useCallback((site: Site) => {
    setW(site, false);
    toast(`${SITE_NAME[site]} 로그인 확인을 멈췄습니다. Aside 창은 직접 닫아 주세요.`, "info");
  }, [toast]);

  const startAside = React.useCallback(async () => {
    if (starting.current) return;
    const wasLogin = status?.aside.state === "login";
    starting.current = true; setAsideStarting(true);
    try {
      try { await launchAside(); } catch (e) { toast(e instanceof Error ? e.message : "Aside를 켜지 못했습니다.", "error"); return; }
      if (wasLogin) { toast("Aside 앱을 앞으로 가져왔습니다. 서버 PC의 Aside 앱에서 계정에 로그인해 주세요.", "info", { title: "Aside 로그인", ms: 9000 }); await refresh(true); return; }
      toast("서버 PC의 Aside 앱을 켜는 중입니다. 최대 1분 걸립니다.", "info", { title: "Aside 켜는 중" });
      const t0 = Date.now();
      while (Date.now() - t0 < ASIDE_WAIT_MAX_MS) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        try {
          const st = await getLoginStatus(true);
          setStatus(st); setError(null);
          if (st.aside.state === "ok") { toast("Aside가 켜졌습니다.", "success"); return; }
          if (st.aside.state === "login") { toast("Aside는 켜졌지만 계정 로그인이 필요합니다. 서버 PC의 Aside 앱에서 로그인해 주세요.", "info", { title: "Aside 로그인", ms: 9000 }); return; }
        } catch { /* 다음 확인에서 다시 시도 */ }
      }
      toast("1분 안에 Aside가 연결되지 않았습니다. 서버 PC에서 Aside 앱과 브라우저 창이 열려 있는지 확인한 뒤 칩을 눌러 다시 시도해 주세요.", "error");
    } finally { starting.current = false; setAsideStarting(false); }
  }, [status, toast, refresh]);

  const value = React.useMemo(() => ({ status, checking, error, refresh, lockFor, waiting, busy: act, login, cancel, asideStarting, startAside }), [status, checking, error, refresh, lockFor, waiting, act, login, cancel, asideStarting, startAside]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}
