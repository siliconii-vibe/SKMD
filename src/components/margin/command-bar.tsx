"use client";
import * as React from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { CodeInput } from "./code-input";
import { Kbd } from "./margin-parts";

type Props = {
  codes: string[]; onChange: (c: string[]) => void; onRun: (c: string[]) => void;
  tone: (code: string) => "error" | "ok" | "none";
  onNote: (msg: string) => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  compact: boolean; loading: boolean; lockedReason: string | null | undefined;
  /** 입력줄 아래 보조 동작(예시 · 지우기 · 전체조회) */
  footer: React.ReactNode;
};

const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/** 명령 바: 검색창처럼 한 줄에 집중. 붙여넣기·칩·Ctrl/⌘+Enter, `/` 로 어디서든 포커스 */
export function CommandBar({ codes, onChange, onRun, tone, onNote, inputRef, compact, loading, lockedReason, footer }: Props) {
  const keys = useMedia("(min-width: 768px)"); // 단축키 안내는 키보드가 있는 화면에서만 그린다
  const mac = React.useSyncExternalStore(() => () => undefined, isMac, () => true);
  return (
    <div className={cn("rounded-card border border-border bg-surface shadow-card transition-[border-color,box-shadow] duration-(--dur-fast) focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--color-focus-ring)]")}>
      <div className={cn("flex items-start gap-3", compact ? "p-2 pl-3" : "p-3 pl-4")}>
        <Search size={compact ? 16 : 20} className={cn("shrink-0 text-muted", compact ? "mt-2" : "mt-2.5")} aria-hidden />
        <CodeInput id="mg-in" codes={codes} onChange={onChange} onRun={onRun} tone={tone} onNote={onNote} inputRef={inputRef} compact={compact} />
        <div className="flex shrink-0 items-center gap-2">
          {keys && <Kbd>/</Kbd>}
          <Button variant="primary" size={compact ? "sm" : "md"} loading={loading} lockedReason={lockedReason} onClick={() => onRun(codes)}>
            {loading ? "불러오는 중" : "불러오기"}
            {!loading && keys && <Kbd className="border-on-action/30 bg-transparent text-on-action">{mac ? "⌘ ↵" : "Ctrl ↵"}</Kbd>}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border px-3 py-2">{footer}</div>
    </div>
  );
}
