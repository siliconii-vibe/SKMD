"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Activity, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type Tone } from "@/components/ui/misc";
import { useSession } from "@/components/session-provider";
import { useMedia } from "@/hooks/use-media";
import { JobsChip } from "@/components/shell/jobs-chip";
import { cn } from "@/lib/utils";

// 상단바의 Aside · CMS · 스타일코리안 상태. 세 칩 모두 실제 로그인 상태를 보여 준다.
// 칩(글자색 + soft 배경 + 6px 점)을 누르면 팝오버로 자세한 내용을 보여 준다. 사이트 칩이 "로그인 필요"이면 누르는 즉시 서버 PC의 Aside 창에 로그인 화면이 열린다.
// 로그인(2차 인증 포함)은 서버 PC의 Aside 창에서 운영자가 직접 한다 — 이 화면은 비밀번호를 받지 않는다. Aside 계정 로그인은 자동화할 수 없어 안내만 한다.
type Key = "aside" | "cms" | "sk";
type SiteKey = "cms" | "sk";
const NAME: Record<Key, string> = { aside: "Aside", cms: "CMS", sk: "스타일코리안" };
const TONE_CLS: Record<Tone, string> = { success: "bg-success-soft text-success", info: "bg-info-soft text-info", warning: "bg-warning-soft text-warning", danger: "bg-danger-soft text-danger", neutral: "bg-neutral-soft text-neutral" };
const KEYS: Key[] = ["aside", "cms", "sk"];

function useRows() {
  const { status, error, waiting, asideStarting } = useSession();
  const time = status?.at ? new Date(status.at).toLocaleTimeString("ko-KR", { hour12: false }) : null;
  const row = (k: Key): { tone: Tone; word: string; detail: string } => {
    if (!status) return { tone: error ? "warning" : "neutral", word: error ? "확인 못 함" : "확인 중", detail: error ?? "상태를 확인하는 중입니다." };
    if (k === "aside") {
      const a = status.aside;
      if (asideStarting) return { tone: "info", word: "켜는 중", detail: "서버 PC의 Aside 앱을 켜는 중입니다. 최대 1분 걸립니다." };
      if (a.state === "ok") return { tone: "success", word: "정상", detail: [a.detail, a.account ? `계정 ${a.account}` : ""].filter(Boolean).join(" · ") };
      if (a.state === "login") return { tone: "danger", word: "로그인 필요", detail: "서버 PC의 Aside 앱을 열어 계정에 로그인해 주세요. (Aside 계정 로그인은 앱에서 직접 해야 하며 이 화면에서는 할 수 없습니다.)" };
      return { tone: "danger", word: "꺼짐", detail: a.detail + " 칩을 누르면 서버 PC의 Aside 앱을 켭니다." };
    }
    if (status.aside.state !== "ok") return { tone: "neutral", word: "확인 불가", detail: "Aside가 정상이어야 확인할 수 있습니다. 먼저 Aside를 해결해 주세요." };
    if (waiting[k]) return { tone: "info", word: "로그인 중", detail: "열린 Aside 창에서 로그인을 마치면 자동으로 확인합니다(최대 5분)." };
    const st = status[k];
    if (st === "ok") return { tone: "success", word: "로그인됨", detail: "서버 PC의 Aside에 이 사이트가 로그인되어 있습니다. 조회·미리보기·등록은 이 계정으로 기록됩니다." };
    if (st === "error") return { tone: "warning", word: "확인 못 함", detail: "로그인 상태를 확인하지 못했습니다. 다시 확인해 주세요." };
    if (st === "check") return { tone: "neutral", word: "확인 중", detail: "상태를 확인하는 중입니다." };
    return { tone: "danger", word: "로그인 필요", detail: "누르면 서버 PC의 Aside 창에 로그인 화면이 열립니다. 그 창에서 직접 로그인(2차 인증 포함)해 주세요." };
  };
  return { row, time };
}

function SiteAction({ k }: { k: SiteKey }) {
  const { waiting, cancel } = useSession();
  if (waiting[k]) return <Button size="sm" variant="secondary" onClick={() => cancel(k)}><X size={13} aria-hidden />확인 멈추기</Button>;
  return null;
}

function Chip({ k }: { k: Key }) {
  const { row, time } = useRows();
  const { refresh, checking, status, busy, login, waiting, asideStarting, startAside } = useSession();
  const r = row(k);
  const cls = cn("inline-flex h-8 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold whitespace-nowrap transition-[box-shadow] duration-(--dur-fast) hover:shadow-card", TONE_CLS[r.tone]);
  const dot = <span aria-hidden className="size-1.5 rounded-pill bg-current" />;
  // 로그인 필요 상태의 사이트 칩을 누르면 바로 로그인 화면을 연다 (별도 [로그인] 버튼 없음)
  if (k !== "aside" && status?.aside.state === "ok" && status[k] === "login" && !waiting[k]) {
    return (
      <Button variant="ghost" size="sm" loading={busy[k]} onClick={() => void login(k)} className={cn(cls, "border-transparent")}
        title="누르면 서버 PC의 Aside 창에 로그인 화면을 엽니다. 2차 인증까지 그 창에서 직접 마치세요." aria-label={`${NAME[k]} 로그인 필요. 눌러서 로그인`}>
        {dot}{NAME[k]} {r.word}
      </Button>
    );
  }
  // Aside 가 꺼져 있으면 칩을 누르는 즉시 서버 PC의 Aside 앱을 켠다. 켜는 동안(최대 1분)은 칩에 "켜는 중"만 보인다.
  if (k === "aside" && (status?.aside.state === "down" || asideStarting)) {
    return (
      <Button variant="ghost" size="sm" loading={asideStarting} disabled={asideStarting} onClick={() => void startAside()} className={cn(cls, "border-transparent")}
        title="누르면 서버 PC의 Aside 앱을 켭니다." aria-label={asideStarting ? "Aside 켜는 중" : "Aside 꺼짐. 눌러서 Aside 앱 켜기"}>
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
            {k !== "aside" && <SiteAction k={k} />}
            {k === "aside" && status?.aside.state === "login" && <Button size="sm" variant="secondary" loading={asideStarting} onClick={() => void startAside()}>Aside 앱 앞으로 가져오기</Button>}
            <Button size="sm" variant="ghost" loading={checking} onClick={() => void refresh(true)}>다시 확인</Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function CompactAction({ k }: { k: Key }) {
  const { status, waiting, busy, login, asideStarting, startAside } = useSession();
  if (k === "aside") return status?.aside.state === "ok" ? null : <Button size="sm" variant="primary" loading={asideStarting} onClick={() => void startAside()}>{status?.aside.state === "login" ? "앱 앞으로 가져오기" : "눌러서 켜기"}</Button>;
  if (status?.aside.state === "ok" && status[k] === "login" && !waiting[k]) return <Button size="sm" variant="primary" loading={busy[k]} onClick={() => void login(k)}>눌러서 로그인</Button>;
  return <SiteAction k={k} />;
}

/** 좁은 화면(1024px 미만): 요약 아이콘 하나 + 팝오버 안에 세 줄. 숨기지 않고 조건부로 그린다. */
function Compact() {
  const { row } = useRows();
  const { refresh, checking } = useSession();
  const tones = KEYS.map((k) => row(k).tone);
  const worst: Tone = tones.includes("danger") ? "danger" : tones.includes("warning") ? "warning" : tones.includes("info") ? "info" : tones.every((t) => t === "success") ? "success" : "neutral";
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label="Aside·로그인 상태 보기" className={cn("inline-flex size-9 items-center justify-center rounded-control", TONE_CLS[worst])}><Activity size={15} aria-hidden /></button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(360px,100vw-24px)] space-y-3 rounded-card border border-border bg-surface p-3 shadow-pop">
          {KEYS.map((k) => {
            const r = row(k);
            return (
              <div key={k} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-text">{NAME[k]}<Badge tone={r.tone}>{r.word}</Badge><span className="ml-auto"><CompactAction k={k} /></span></div>
                <p className="text-xs leading-[1.55] text-text-2">{r.detail}</p>
              </div>
            );
          })}
          <Button size="sm" variant="ghost" loading={checking} onClick={() => void refresh(true)}>다시 확인</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function HeaderStatus() {
  const narrow = useMedia("(max-width: 1023.98px)");
  if (narrow) return <span className="inline-flex items-center gap-2"><JobsChip compact /><Compact /></span>;
  return (
    <div className="flex items-center gap-3" aria-label="Aside·로그인 상태">
      <JobsChip />
      {KEYS.map((k) => <Chip key={k} k={k} />)}
    </div>
  );
}
