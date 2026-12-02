"use client";
import * as React from "react";
import { CheckCircle2, CircleAlert, ExternalLink, LogIn, LogOut, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { Input } from "@/components/ui/inputs";
import { Card, CardHead } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useSession } from "@/components/session-provider";
import { loginSite, logoutSite, openLogin, type SiteLoginState } from "@/lib/api";
import { ERR, type ErrorCode } from "@/shared/errors";

// 시작 전 체크리스트 세 줄: Aside(서버 상태) · CMS(<이름> 또는 로그인 칸) · 스타일코리안(<이름> 또는 로그인 칸)
// CMS·스타일코리안은 접속한 사용자 본인 계정으로 로그인한다. 비밀번호는 입력해서 보낸 즉시 이 화면에서도 비운다.
const SITES = [
  { key: "cms", label: "CMS", full: "CMS" },
  { key: "sk", label: "스타일코리안 어드민", full: "스타일코리안 어드민" },
] as const;

function LoginRow({ site, state, user }: { site: (typeof SITES)[number]; state: SiteLoginState; user: string | null | undefined }) {
  const { toast } = useToast();
  const { refresh, status } = useSession();
  const [id, setId] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [busy, setBusy] = React.useState<"login" | "logout" | "open" | null>(null);
  const asideOk = status?.aside.ok ?? true;
  const lock = asideOk ? null : ERR[(status?.aside.code ?? "ASIDE_DOWN") as ErrorCode];
  const ok = state === "ok";

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id.trim() || !pw) { toast("아이디와 비밀번호를 입력해 주세요.", "error"); return; }
    setBusy("login");
    try {
      const r = await loginSite(site.key, id.trim(), pw);
      setPw("");
      toast(`${site.full}에 ${r.user} 계정으로 로그인했습니다.`, "success");
      await refresh();
    } catch (err) {
      setPw("");
      toast(err instanceof Error ? err.message : "로그인하지 못했습니다.", "error");
    } finally { setBusy(null); }
  };
  const doLogout = async () => {
    setBusy("logout");
    try { await logoutSite(site.key); toast(`${site.full}에서 로그아웃했습니다.`, "success"); await refresh(); }
    catch (err) { toast(err instanceof Error ? err.message : "로그아웃하지 못했습니다.", "error"); }
    finally { setBusy(null); }
  };
  const doOpen = async () => {
    setBusy("open");
    try { await openLogin(site.key); toast(`서버 PC의 Aside에서 ${site.full} 로그인 화면을 열었습니다. 그 화면에서 직접 로그인한 뒤 [다시 확인]을 누르세요.`, "success"); }
    catch (err) { toast(err instanceof Error ? err.message : "로그인 화면을 열지 못했습니다.", "error"); }
    finally { setBusy(null); }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="flex min-w-56 items-center gap-2 font-semibold">
        {ok ? <CheckCircle2 size={16} className="text-success" aria-hidden /> : <CircleAlert size={16} className="text-muted" aria-hidden />}
        {site.label}
      </div>
      {ok ? (
        <>
          <Badge tone="success">{user ? `${user} 로그인됨` : "로그인됨"}</Badge>
          <Button size="sm" variant="secondary" onClick={doLogout} loading={busy === "logout"} lockedReason={lock}><LogOut size={13} aria-hidden />로그아웃</Button>
        </>
      ) : (
        <>
          <Badge tone={state === "error" ? "warning" : state === "check" ? "neutral" : "danger"}>{state === "check" ? "확인 중" : state === "error" ? "확인하지 못함" : "로그인 필요"}</Badge>
          <form onSubmit={doLogin} className="flex flex-wrap items-center gap-2" autoComplete="off">
            <div className="w-40"><Input sm placeholder={site.key === "sk" ? "이메일" : "아이디"} aria-label={`${site.label} 아이디`} value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" spellCheck={false} /></div>
            <div className="w-40"><Input sm type="password" placeholder="비밀번호" aria-label={`${site.label} 비밀번호`} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
            <Button size="sm" variant="primary" type="submit" loading={busy === "login"} lockedReason={lock}><LogIn size={13} aria-hidden />로그인</Button>
          </form>
          <Button size="sm" variant="outline" onClick={doOpen} loading={busy === "open"} lockedReason={lock} title="캡차·2단계 인증이 필요할 때: 서버 PC의 Aside 화면에서 직접 로그인합니다"><ExternalLink size={13} aria-hidden />Aside에서 직접 로그인</Button>
        </>
      )}
    </li>
  );
}

export function LoginChecklist() {
  const { status, checking, refresh, error } = useSession();
  const aside = status?.aside;
  return (
    <Card>
      <CardHead title="시작 전 체크리스트">
        <Button size="sm" variant="secondary" onClick={() => void refresh()} loading={checking}><RefreshCw size={13} aria-hidden />다시 확인</Button>
      </CardHead>
      <div className="px-4 pb-2">
        <p className="pt-3 text-sm leading-[1.55] text-text-2">
          Aside는 서버 PC 운영자 계정이 항상 켜 둡니다. CMS와 스타일코리안 어드민은 <b className="font-bold text-text">본인 계정</b>으로 로그인해야 조회·등록할 수 있고, 기록도 본인 계정으로 남습니다. 비밀번호는 로그인에만 쓰고 저장하지 않습니다.
        </p>
        <ul className="divide-y divide-border">
          <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <div className="flex min-w-56 items-center gap-2 font-semibold">
              {aside?.ok ? <CheckCircle2 size={16} className="text-success" aria-hidden /> : <CircleAlert size={16} className="text-muted" aria-hidden />}
              Aside — 서버 상태
            </div>
            {!status ? <Badge tone="neutral">{error ? "확인하지 못함" : "확인 중"}</Badge>
              : aside?.ok ? <Badge tone="success">정상</Badge>
              : <Badge tone="danger">{aside?.code === "ASIDE_LOGIN_REQUIRED" ? "서버 PC Aside 로그인 필요" : "서버 PC Aside 연결 안 됨"}</Badge>}
            {aside && !aside.ok && <span className="text-sm text-text-2">{ERR[(aside.code ?? "ASIDE_DOWN") as ErrorCode]}</span>}
          </li>
          {SITES.map((s) => (
            <LoginRow key={s.key} site={s} state={status ? status[s.key] : "check"} user={status ? (s.key === "cms" ? status.cmsUser : status.skUser) : null} />
          ))}
        </ul>
      </div>
    </Card>
  );
}
