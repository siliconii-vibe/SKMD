"use client";
import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** 세트코드 한 개의 최대 길이 */
const MAX_LEN = 60;
const SEP = /[\s,;]+/;

/** 붙여넣은 글을 코드 목록으로: 구분자(줄바꿈·공백·쉼표·세미콜론)로 나누고, 이미 있는 코드는 건너뛴다 */
function mergeCodes(base: string[], raw: string): { codes: string[]; dup: number; tooLong: number } {
  const seen = new Set(base);
  const codes = [...base];
  let dup = 0, tooLong = 0;
  for (const t of raw.split(SEP)) {
    if (!t) continue;
    if (t.length > MAX_LEN) { tooLong++; continue; }
    if (seen.has(t)) { dup++; continue; }
    seen.add(t); codes.push(t);
  }
  return { codes, dup, tooLong };
}

type Props = {
  codes: string[]; onChange: (c: string[]) => void; onRun: (c: string[]) => void;
  /** 불러온 뒤 코드별 결과(칩 색에 쓴다) */
  tone: (code: string) => "error" | "ok" | "none";
  onNote: (msg: string) => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  /** 결과가 떠 있을 때는 칩 영역을 낮게 */
  compact: boolean;
  id: string;
};

/** 칩(토큰) 입력: 붙여넣기·Enter·쉼표로 코드를 칩으로 바꾸고, Ctrl/⌘+Enter 로 바로 실행한다 (테두리는 바깥 명령 바가 그린다) */
export function CodeInput({ codes, onChange, onRun, tone, onNote, inputRef, compact, id }: Props) {
  const [text, setText] = React.useState("");

  const add = (raw: string): string[] => {
    const r = mergeCodes(codes, raw);
    const notes = [r.dup ? `중복 ${r.dup}개는 합쳤습니다.` : "", r.tooLong ? `너무 긴 코드 ${r.tooLong}개는 뺐습니다.` : ""].filter(Boolean);
    if (notes.length) onNote(notes.join(" "));
    onChange(r.codes);
    return r.codes;
  };
  const commit = () => { if (!text.trim()) return codes; setText(""); return add(text); };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onRun(commit()); return; }
    if (e.key === "Enter" || e.key === ",") { if (text.trim()) { e.preventDefault(); commit(); } else if (e.key === "Enter") e.preventDefault(); return; }
    if (e.key === "Backspace" && !text && codes.length) onChange(codes.slice(0, -1));
    if (e.key === "Escape") e.currentTarget.blur();
  };

  return (
    <div onClick={() => inputRef.current?.focus()}
      className={cn("flex min-w-0 flex-1 cursor-text flex-wrap items-center gap-1.5 overflow-auto", compact ? "max-h-24 min-h-8" : "max-h-48 min-h-10")}>
      {codes.map((c) => {
        const t = tone(c);
        return (
          <span key={c} className={cn("inline-flex items-center gap-1 rounded-control py-0.5 pr-0.5 pl-2.5 font-mono text-xs", t === "error" ? "bg-danger-soft text-danger" : "bg-surface-2 text-text")}>
            {c}{t === "error" && <span className="font-sans font-semibold">실패</span>}
            <button type="button" aria-label={`${c} 빼기`} onClick={(e) => { e.stopPropagation(); onChange(codes.filter((x) => x !== c)); }}
              className="inline-flex size-5 items-center justify-center rounded-tile text-muted transition-colors duration-(--dur-fast) hover:bg-border hover:text-text">
              <X size={12} aria-hidden />
            </button>
          </span>
        );
      })}
      <textarea ref={inputRef} id={id} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
        onBlur={() => { if (text.trim()) commit(); }}
        onPaste={(e) => { const t = e.clipboardData.getData("text"); if (!SEP.test(t.trim())) return; e.preventDefault(); add(text + " " + t); setText(""); }}
        aria-label="번들 세트코드"
        placeholder={codes.length ? "코드를 더 붙여넣을 수 있습니다" : "세트코드를 붙여넣으세요 (줄바꿈·쉼표·공백으로 여러 개)"}
        className={cn("min-w-48 flex-1 resize-none bg-transparent py-1 font-mono text-text placeholder:font-sans placeholder:text-muted focus-visible:outline-none", compact ? "text-sm" : "text-md")} />
    </div>
  );
}
