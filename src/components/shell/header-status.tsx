"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Activity, LogOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type Tone } from "@/components/ui/misc";
import { useSession } from "@/components/session-provider";
import { useMedia } from "@/hooks/use-media";
import { JobsChip } from "@/components/shell/jobs-chip";
import { ERR, type ErrorCode } from "@/shared/errors";
import { cn } from "@/lib/utils";

// 상단바의 서버 상태 · CMS · 스타일코리안 로그인 상태와 로그인/로그아웃 버튼.
// 칩(글자색 + soft 배경 + 6px 점)을 누르면 팝오버로 자세한 내용(마지막 확인 시각·로그인한 사용자 등)을 보여 준다.
// 로그인은 서버 PC의 Aside 창에서 사용자가 직접 한다(2차 인증 포함) — 이 화면은 비밀번호를 받지 않는다.
type Key = "aside" | "cms" | "sk";
const NAME: Record<Key, string> = { aside: "서버", cms: "CMS", sk: "스타일코리안" };
const TONE_CLS: Record<Tone, string> = { success: "bg-success-soft text-success", info: "bg-info-soft text-info", warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger", neutral: "bg-neutral-soft text-neutral" };

function useRows() {
  const { status, error, waiting } = useSession();
  const time = status?.at ? new Date(status.at).toLocaleTimeString("ko-KR", { hour12: false }) : null;
  const row = (k: Key): { tone: Tone; word: string; detail: string } => {
    if (!status) return { tone: error ? "warning" : "neutral", word: error ? "확인 못 함" : "확인 중", detail: error ?? "상태를 확인하는 중입니다." };
    if (k === "aside") {
      const a = status.aside;
      return a.ok ? { tone: "success", word: "정상", detail: `Aside 정상${a.account ? ` · 계정 ${a.account}` : ""}` }
        : { tone: "danger", word: a.code === "ASIDE_LOGIN_REQUIRED" ? "로그인 필요" : "연결 안 됨", detail: ERR[(a.code ?? "ASIDE_DOWN") as ErrorCode] };
    }
    if (waiting[k]) return { tone: "info", word: "로그인 중", detail: "열린 Aside 창에서 로그인을 마치면 자동으로 확인합니다(최대 5분)." };
    const st = status[k];
    const user = k === "cms" ? status.cmsUser : status.skUser;
    if (st === "ok") {
      const h = status.handoff?.[k], ht = status.http?.[k];
      const parts = [user ? `${user} 계정으로 로그인됨` : "로그인됨 (계정 정보는 읽지 않습니다)", ht ? `서버 요청: ${ht.ok ? "가능" : "불가"}` : "", h ? `Aside 작업: ${h.ok ? "가능" : "불가 — " + h.note}` : ""].filter(Boolean);
      return { tone: h && !h.ok ? "warning" : "success", word: h && !h.ok ? "로그인됨(Aside 불가)" : "로그인됨", detail: parts.join(" · ") };
    }
    if (st === "error") return { tone: "warning", word: "확인 못 함", detail: "로그인 상태를 확인하지 못했습니다. 다시 확인해 주세요." };
    return { tone: "danger", word: "로그인 필요", detail: "본인 계정으로 로그인해야 조회·등록할 수 있습니다." };
  };
  return { row, time };
}

/** 팝오버 안 버튼: 로그인 대기 중이면 [취소], 로그인돼 있으면 [로그아웃]. 로그인 시작은 칩을 누른다(별도 버튼 없음). */
function Actions({ k }: { k: "cms" | "sk" }) {
  const { status, waiting, busy, cancel, logout } = useSession();
  const lock = status && !status.aside.ok ? ERR[(status.aside.code ?? "ASIDE_DOWN") as ErrorCode] : null;
  if (waiting[k]) return <Button size="sm" variant="secondary" onClick={() => void cancel(k)}><X size={13} aria-hidden />취소</Button>;
  if (status?.[k] === "ok") return <Button size="sm" variant="secondary" loading={busy[k] === "logout"} lockedReason={lock} onClick={() => void logout(k)}><LogOut size={13} aria-hidden />로그아웃</Button>;
  return null;
}

function Chip({ k }: { k: Key }) {
  const { row, time } = useRows();
  const { refresh, checking, status, busy, login, waiting } = useSession();
  const r = row(k);
  const cls = cn("inline-flex h-8 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold whitespace-nowrap transition-[box-shadow] duration-(--dur-fast) hover:shadow-card", TONE_CLS[r.tone]);
  const dot = <span aria-hidden className="size-1.5 rounded-pill bg-current" />;
  // 로그인 필요 상태의 칩을 누르면 바로 로그인을 시작한다 (별도 [로그인] 버튼 없음)
  if (k !== "aside" && status?.[k] === "login" && !waiting[k]) {
    const lock = !status.aside.ok ? ERR[(status.aside.code ?? "ASIDE_DOWN") as ErrorCode] : null;
    return (
      <Button variant="ghost" size="sm" loading={busy[k] === "start"} lockedReason={lock} onClick={() => void login(k)} className={cn(cls, "border-transparent")}
        title="누르면 로그인 창을 엽니다. 2차 인증까지 그 창에서 직접 마치세요." aria-label={`${NAME[k]} 로그인 필요. 눌러서 로그인`}>
        {dot}{NAME[k]} {r.word}
      </Button>
    );
  }
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label={`${NAME[k]} 상태: ${r.word}. 자세히 보기`} className={cls}>{dot}{NAME[k]} {r.word}</button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(320px,100vw-32px)] space-y-2 rounded-card border border-border bg-surface p-3 text-sm text-text-2 shadow-pop">
          <div className="flex items-center gap-2 font-bold text-text">{NAME[k]}<Badge tone={r.tone}>{r.word}</Badge></div>
          <p className="leading-[1.55]">{r.detail}</p>
          {time && <p className="text-xs text-muted">마지막 확인 <span className="tabular-nums">{time}</span></p>}
          <div className="flex flex-wrap items-center gap-2">
            {k !== "aside" && <Actions k={k} />}
            <Button size="sm" variant="ghost" loading={checking} onClick={() => void refresh()}>다시 확인</Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function CompactAction({ k }: { k: "cms" | "sk" }) {
  const { status, waiting, busy, login } = useSession();
  const lock = status && !status.aside.ok ? ERR[(status.aside.code ?? "ASIDE_DOWN") as ErrorCode] : null;
  if (status?.[k] === "login" && !waiting[k]) return <Button size="sm" variant="primary" loading={busy[k] === "start"} lockedReason={lock} onClick={() => void login(k)}>로그인 필요 — 눌러서 로그인</Button>;
  return <Actions k={k} />;
}

/** 좁은 화면(1024px 미만): 요약 아이콘 하나 + 팝오버 안에 세 줄. 숨기지 않고 조건부로 그린다. */
function Compact() {
  const { row } = useRows();
  const { refresh, checking } = useSession();
  const tones = (["aside", "cms", "sk"] as Key[]).map((k) => row(k).tone);
  const worst: Tone = tones.includes("danger") ? "danger" : tones.includes("warning") ? "warning" : tones.includes("info") ? "info" : tones.every((t) => t === "success") ? "success" : "neutral";
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label="서버·로그인 상태 보기" className={cn("inline-flex size-9 items-center justify-center rounded-control", TONE_CLS[worst])}><Activity size={15} aria-hidden /></button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(360px,100vw-24px)] space-y-3 rounded-card border border-border bg-surface p-3 shadow-pop">
          {(["aside", "cms", "sk"] as Key[]).map((k) => {
            const r = row(k);
            return (
              <div key={k} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-text">{NAME[k]}<Badge tone={r.tone}>{r.word}</Badge>{k !== "aside" && <span className="ml-auto"><CompactAction k={k} /></span>}</div>
                <p className="text-xs leading-[1.55] text-text-2">{r.detail}</p>
              </div>
            );
          })}
          <Button size="sm" variant="ghost" loading={checking} onClick={() => void refresh()}>다시 확인</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function HeaderStatus() {
  const narrow = useMedia("(max-width: 1023.98px)");
  if (narrow) return <span className="inline-flex items-center gap-2"><JobsChip compact /><Compact /></span>;
  return (
    <div className="flex items-center gap-3" aria-label="서버·로그인 상태">
      <JobsChip />
      <Chip k="aside" />
      <Chip k="cms" />
      <Chip k="sk" />
    </div>
  );
}
