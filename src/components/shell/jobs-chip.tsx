"use client";
import * as React from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { ListChecks, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type Tone } from "@/components/ui/misc";
import { useJobs } from "@/components/jobs-provider";
import { cn } from "@/lib/utils";
import type { JobView } from "@/shared/types";

// 상단바의 백그라운드 작업 칩: "진행 중 n건" → 팝오버에 작업별 단계·경과·결과. 화면을 옮겨 다녀도 이어진다.
const TONE: Record<JobView["state"], Tone> = { running: "info", done: "success", error: "danger" };
const WORD: Record<JobView["state"], string> = { running: "진행 중", done: "완료", error: "실패" };
const mins = (a: number, b: number) => { const m = Math.floor((b - a) / 60000); return m < 1 ? "1분 미만" : `${m}분`; };

export function JobsChip({ compact }: { compact?: boolean }) {
  const { jobs, confirmSubmit, dismiss } = useJobs();
  const [now, setNow] = React.useState(0);
  React.useEffect(() => { const t0 = setTimeout(() => setNow(Date.now()), 0); const t = setInterval(() => setNow(Date.now()), 15000); return () => { clearTimeout(t0); clearInterval(t); }; }, []);
  if (jobs.length === 0) return null;
  const running = jobs.filter((j) => j.state === "running").length;
  const tone: Tone = running ? "info" : jobs.some((j) => j.state === "error") ? "danger" : "success";
  const cls = { info: "bg-info-soft text-info", danger: "bg-danger-soft text-danger", success: "bg-success-soft text-success", warning: "", neutral: "" }[tone];
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button id="jobs-chip" type="button" aria-label={running ? `작업 ${running}건 진행 중. 목록 보기` : "최근 작업 보기"} className={cn("inline-flex h-8 items-center gap-1.5 rounded-pill px-2.5 text-xs font-semibold whitespace-nowrap hover:shadow-card", cls)}>
          <ListChecks size={14} aria-hidden />
          {!compact && (running ? `작업 ${running}건 진행 중` : "최근 작업")}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) max-h-[70vh] w-[min(420px,100vw-24px)] space-y-3 overflow-auto rounded-card border border-border bg-surface p-3 shadow-pop">
          <div className="text-sm font-bold text-text">백그라운드 작업</div>
          {jobs.map((j) => (
            <div key={j.id} className="space-y-1 border-t border-border pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text">
                <span className="min-w-0 truncate">{j.cd}</span>
                <Badge tone={TONE[j.state]}>{WORD[j.state]}</Badge>
                <span className="text-xs font-medium text-muted">{j.submit ? "등록" : "미리보기"}</span>
                {j.state !== "running" && <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label="목록에서 지우기" onClick={() => dismiss(j.id)}><X size={14} aria-hidden /></Button>}
              </div>
              <div className="text-xs text-text-2">{j.state === "error" ? j.error?.message : j.state === "done" ? j.summary : j.phase}</div>
              <div className="text-xs text-muted tabular-nums">{new Date(j.startedAt).toLocaleTimeString("ko-KR", { hour12: false })} 시작 · {j.state === "running" ? (now ? `경과 ${mins(j.startedAt, now)}` : "") : `소요 ${mins(j.startedAt, j.endedAt ?? j.startedAt)}`}</div>
              <div className="flex flex-wrap gap-2 pt-1">
                {j.state === "done" && !j.submit && <Button size="sm" variant="primary" onClick={() => confirmSubmit(j)}>미리보기 보기</Button>}
                {j.state === "done" && j.submit && <Button size="sm" variant="secondary" asChild><Link href={`/detail/${encodeURIComponent(j.cd)}`}>상품 보기</Link></Button>}
              </div>
            </div>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
