"use client";
import * as React from "react";
import { ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { Kbd } from "./margin-parts";
import { intentChips, parsePrompt, without, type ChipId, type Intent } from "./prompt-parse";

type Props = {
  /** 보내기: 칩에서 지운 것을 뺀 의도와 원문 */
  onSubmit: (intent: Intent, text: string) => boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  /** 불러오는 중이라 보내기 버튼을 쉬게 한다 */
  busy: boolean;
  /** 시작 화면: 크고 넉넉하게 */
  hero: boolean;
  /** 입력창 안 왼쪽 도구 (계산 설정 · 전체조회 옵션) */
  tools: React.ReactNode;
  /** 바깥에서 글을 채워 넣을 때 (제안 칩) */
  fill: { text: string; n: number } | null;
};

/** 프롬프트 입력: 여러 줄 · 자동 높이 · Enter 보내기 / Shift+Enter 줄바꿈, 아래에 "이렇게 이해했어요" 칩 */
export function Composer({ onSubmit, inputRef, busy, hero, tools, fill }: Props) {
  const [text, setText] = React.useState("");
  const [off, setOff] = React.useState<ReadonlySet<ChipId>>(() => new Set<ChipId>());
  const keys = useMedia("(min-width: 768px)"); // 단축키 안내는 키보드가 있는 화면에서만 그린다
  const [seen, setSeen] = React.useState(0);
  if (fill && fill.n !== seen) { setSeen(fill.n); setText(fill.text); setOff(new Set<ChipId>()); }

  const raw = React.useMemo(() => parsePrompt(text), [text]);
  const intent = React.useMemo(() => without(raw, off), [raw, off]);
  const chips = intentChips(intent);

  // 글 길이에 따라 높이를 늘린다 (최대 높이를 넘으면 안에서 스크롤)
  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text, inputRef, hero]);

  const send = () => {
    if (!text.trim()) return;
    if (!onSubmit(intent, text)) return; // 보낼 수 없으면(이유는 토스트) 글을 그대로 둔다
    setText(""); setOff(new Set<ChipId>());
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    if (e.shiftKey) return; // 줄바꿈
    e.preventDefault();
    send();
  };
  const dismiss = (id: ChipId) => setOff(new Set([...off, id]));

  return (
    <div className="space-y-2">
      <div className={cn("rounded-card border border-border bg-surface shadow-card transition-[border-color,box-shadow] duration-(--dur-base) focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--color-focus-ring)]", hero && "shadow-pop")}>
        <textarea ref={inputRef} id="mg-in" rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          aria-label="질문 또는 세트코드"
          placeholder={hero ? "세트코드를 붙여넣거나, 궁금한 것을 문장으로 물어보세요" : "이어서 물어보세요  예) 적자만, 마진 낮은 순으로"}
          className={cn("block w-full resize-none bg-transparent px-4 pt-4 pb-2 text-text placeholder:text-muted focus-visible:outline-none!", hero ? "max-h-64 min-h-20 text-md" : "max-h-48 min-h-12 text-base")} />
        <div className="flex items-center gap-1 px-2 pb-2">
          {tools}
          <span className="ml-auto flex items-center gap-2">
            {keys && text.trim() !== "" && <span className="text-2xs text-muted"><Kbd>Enter</Kbd> 보내기 · <Kbd>Shift</Kbd> + <Kbd>Enter</Kbd> 줄바꿈</span>}
            <Button variant="primary" size="icon-sm" className="rounded-pill" aria-label="보내기" disabled={!text.trim()} loading={busy} onClick={send}><ArrowUp size={16} aria-hidden /></Button>
          </span>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="rise-in flex flex-wrap items-center gap-1.5 px-1" aria-label="이렇게 이해했어요">
          <span className="text-xs text-muted">이렇게 이해했어요</span>
          {chips.map((c) => (
            <span key={c.id} className="inline-flex h-7 items-center gap-0.5 rounded-pill bg-accent-soft pr-0.5 pl-2.5 text-xs font-semibold text-text">
              {c.label}
              <button type="button" aria-label={`${c.label} 빼기`} onClick={() => dismiss(c.id)} className="inline-flex size-6 items-center justify-center rounded-pill text-muted transition-colors duration-(--dur-fast) hover:bg-border hover:text-text"><X size={12} aria-hidden /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
