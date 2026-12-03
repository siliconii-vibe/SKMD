"use client";
import * as React from "react";
import { History, SearchCheck, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Kbd } from "./margin-parts";
import { parseCodes } from "./parse-codes";
import type { LookupProgress } from "./set-query";

type Props = {
  text: string; onText: (t: string) => void; inputRef: React.RefObject<HTMLTextAreaElement | null>;
  /** 세트코드 불러오기 / 전체조회 */
  loading: boolean; lookupBusy: boolean; onLoad: () => void; onLookup: () => void;
  /** 설정 · 전체조회 옵션 팝오버 자리 */
  tools: React.ReactNode;
  /** 진행 표시 */
  progress: { label: string; done: number; total: number } | null;
  lookupProgress: LookupProgress | null;
};

/** 진행 막대: 총 개수를 모르면(total 0) 흐르는 막대 */
function ProgressLine({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total || undefined} aria-valuenow={total ? done : undefined} className="flex items-center gap-3">
      <div className="h-1 flex-1 overflow-hidden rounded-pill bg-surface-2">
        {total > 0 ? <div className="h-full rounded-pill bg-accent transition-[width] duration-(--dur-base)" style={{ width: `${(done / total) * 100}%` }} /> : <div className="topbar-progress h-full w-1/3 rounded-pill" />}
      </div>
      <span className="text-xs whitespace-nowrap text-muted tabular-nums">{label}{total > 0 ? ` ${done.toLocaleString()} / ${total.toLocaleString()}` : ""}</span>
    </div>
  );
}

/** 상단 컨트롤 바: 세트코드 붙여넣기 · 불러오기 · 전체조회 · 계산 설정 */
export function ControlBar({ text, onText, inputRef, loading, lookupBusy, onLoad, onLookup, tools, progress, lookupProgress }: Props) {
  const n = React.useMemo(() => parseCodes(text).codes.length, [text]);
  const busy = loading || lookupBusy;
  const lines = text.split("\n").length;
  return (
    <section aria-label="세트코드 불러오기" className="rounded-card border border-border bg-surface p-3 shadow-card">
      <div className="flex flex-wrap items-start gap-2">
        <div className="relative min-w-64 flex-1">
          <textarea ref={inputRef} rows={Math.min(4, Math.max(1, lines))} value={text} onChange={(e) => onText(e.target.value)} aria-label="세트코드 (여러 개 붙여넣기)"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) onLoad(); } }}
            placeholder="세트코드를 붙여넣으세요. 여러 개는 띄어쓰기·줄바꿈·쉼표로 나눠요."
            className={cn("block min-h-8 w-full resize-none rounded-control border border-border bg-surface px-3 py-1.5 pr-16 text-sm leading-normal text-text placeholder:text-muted focus-visible:border-focus-border focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)] focus-visible:outline-none")} />
          {n > 0 && <span className="pointer-events-none absolute top-1.5 right-3 rounded-pill bg-surface-2 px-2 py-0.5 text-2xs font-semibold text-text-2 tabular-nums">{n.toLocaleString()}개</span>}
        </div>
        <Button size="sm" variant="primary" className="h-8" loading={loading} disabled={lookupBusy || n === 0} title="Enter 로도 불러옵니다 (줄바꿈은 Shift + Enter)" onClick={onLoad}>불러오기</Button>
        <span aria-hidden className="mx-1 hidden h-8 w-px bg-border-strong md:block" />
        <Button size="sm" variant="secondary" loading={lookupBusy} disabled={loading} onClick={onLookup}><SearchCheck size={13} aria-hidden />세트코드 전체조회</Button>
        {tools}
      </div>
      {(progress || lookupProgress || lookupBusy) && (
        <div className="mt-3" role="status" aria-live="polite">
          {lookupBusy
            ? <ProgressLine label={lookupProgress?.phase ?? "전체조회를 시작합니다"} done={lookupProgress?.done ?? 0} total={lookupProgress?.total ?? 0} />
            : progress && <ProgressLine label={progress.label} done={progress.done} total={progress.total} />}
        </div>
      )}
    </section>
  );
}

type EmptyProps = { onExample: () => void; onLookup: () => void; onSaved: (() => void) | null; savedN: number; disabled: boolean };

/** 데이터가 없을 때의 빈 상태 */
export function EmptyDash({ onExample, onLookup, onSaved, savedN, disabled }: EmptyProps) {
  return (
    <section aria-label="시작하기" className="rise-in flex flex-col items-center gap-5 rounded-card border border-dashed border-border-strong bg-surface px-6 py-16 text-center max-md:py-10">
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-text">세트코드를 불러오면 마진 대시보드가 만들어져요</h2>
        <p className="mx-auto max-w-lg text-base leading-relaxed text-muted">위 입력칸에 세트코드를 붙여넣고 <b className="font-semibold text-text-2">불러오기</b>를 누르세요. 적자 번들, 단가가 빠진 구성품, 마진 분포를 한눈에 볼 수 있어요. 입력칸에서 <Kbd>Enter</Kbd> 로도 불러와요.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" disabled={disabled} onClick={onExample}><WandSparkles size={15} aria-hidden />예시 넣기</Button>
        <Button variant="secondary" disabled={disabled} onClick={onLookup}><SearchCheck size={15} aria-hidden />판매중 세트코드 전체조회</Button>
        {onSaved && <Button variant="secondary" disabled={disabled} onClick={onSaved}><History size={15} aria-hidden />지난번 세트코드 {savedN.toLocaleString()}개 넣기</Button>}
      </div>
    </section>
  );
}
