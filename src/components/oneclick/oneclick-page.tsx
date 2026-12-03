"use client";
import * as React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Page, PageBar } from "@/components/shell/page-bar";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Textarea } from "@/components/ui/inputs";
import { Card } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";

// 원클릭 번들생성 — 구성품 상품코드를 입력해 목록을 만든다 (입력 방식 3가지). 기존 화면 그대로(목록 만들기까지).
const MODES = [
  { key: "one", label: "1SKU씩 입력하기", hint: "상품코드 1개를 입력하고 Enter 또는 [추가]를 누르세요.", ph: "예: HAHP03-MPSet3", split: /^$/ },
  { key: "col", label: "1열로 입력하기", hint: "한 줄에 상품코드 1개씩 입력(또는 엑셀 열 붙여넣기)한 뒤 [추가]를 누르세요.", ph: "HAHP03-MPSet3\nHAHC02-OSSET\nTKBCM11-LRC2", split: /\r?\n/ },
  { key: "com", label: "콤마로 입력하기", hint: "상품코드를 쉼표(,)로 구분해 입력한 뒤 [추가]를 누르세요.", ph: "HAHP03-MPSet3, HAHC02-OSSET, TKBCM11-LRC2", split: /,/ },
] as const;
type ModeKey = (typeof MODES)[number]["key"];

export function OneclickPage() {
  const { toast } = useToast();
  const [mode, setMode] = React.useState<ModeKey>("one");
  const [text, setText] = React.useState("");
  const [codes, setCodes] = React.useState<string[]>([]);
  const inputRef = React.useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const m = MODES.find((x) => x.key === mode) ?? MODES[0];

  React.useEffect(() => {
    try { const v = sessionStorage.getItem("ocmode"); const f = MODES.find((x) => x.key === v); if (f) setTimeout(() => setMode(f.key), 0); } catch { /* 저장 불가 */ }
  }, []);

  const change = (k: ModeKey) => {
    setMode(k);
    setText((t) => (k === "one" ? (t.split(/[\r\n,]/)[0] ?? "") : t));
    try { sessionStorage.setItem("ocmode", k); } catch { /* 저장 불가 */ }
  };

  const push = () => {
    const parts = (mode === "one" ? [text] : text.split(m.split)).map((s) => s.trim()).filter(Boolean);
    let dup = 0, bad = 0;
    const next = [...codes];
    const badParts: string[] = [];
    for (const p of parts) {
      if (p.length > 60 || /\s/.test(p)) { bad++; badParts.push(p); continue; }
      if (next.some((c) => c.toLowerCase() === p.toLowerCase())) dup++; else next.push(p);
    }
    setCodes(next);
    setText(bad ? badParts.join(mode === "com" ? ", " : "\n") : "");
    if (dup) toast(`이미 입력된 코드 ${dup}개는 건너뛰었습니다.`, "info");
    if (bad) toast(`공백이 있거나 너무 긴 항목 ${bad}개는 추가하지 않았습니다. 입력 방식을 확인하세요.`, "error");
    if (parts.length && !dup && !bad) toast(`상품코드 ${parts.length}개를 추가했습니다.`, "success");
    inputRef.current?.focus();
  };

  return (
    <>
      <PageBar title="원클릭 번들생성" back={{ href: "/", label: "홈으로" }} description="구성품 상품코드를 입력해 가상 번들(virtual bundle)을 만듭니다." />
      <Page>
        <Card className="p-6">
          <label htmlFor="oc-code" className="mb-2 block text-base font-semibold">구성품 상품코드</label>
          <div className="mb-3"><Segmented label="입력 방식" value={mode} onChange={change} options={MODES.map((x) => ({ value: x.key, label: x.label }))} /></div>
          <p className="mb-3 text-sm text-muted">{m.hint}</p>
          <div className="flex flex-wrap items-start gap-2">
            {mode === "one"
              ? <Input id="oc-code" ref={(el) => { inputRef.current = el; }} value={text} placeholder={m.ph} autoComplete="off" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); push(); } }} className="flex-1" />
              : <Textarea id="oc-code" ref={(el) => { inputRef.current = el; }} rows={12} value={text} placeholder={m.ph} autoComplete="off" onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1 font-mono" />}
            <Button variant="primary" onClick={push}><Plus size={15} aria-hidden />추가</Button>
          </div>
          <div className="mt-5 mb-2 flex items-center justify-between text-sm">
            <span className="text-text-2">구성품 <b className="font-bold text-text tabular-nums">{codes.length}</b>개</span>
            {codes.length > 0 && <Button size="sm" variant="secondary" onClick={() => { setCodes([]); toast("입력한 상품코드를 모두 지웠습니다.", "success"); }}><Trash2 size={13} aria-hidden />전체 삭제</Button>}
          </div>
          <ul className="flex min-h-32 flex-wrap content-start gap-2 rounded-control border border-dashed border-border bg-surface-2 p-4">
            {codes.length === 0 && <li className="text-sm text-muted">아직 입력한 상품코드가 없습니다.</li>}
            {codes.map((c, i) => (
              <li key={c} className="inline-flex items-center gap-1 rounded-pill border border-border-strong bg-surface-2 py-1 pr-1 pl-3 text-sm">
                <span>{c}</span>
                <button type="button" aria-label={`${c} 삭제`} onClick={() => setCodes((l) => l.filter((_, j) => j !== i))} className="rounded-pill p-1 text-muted hover:bg-row-hover hover:text-text"><X size={13} strokeWidth={2.5} aria-hidden /></button>
              </li>
            ))}
          </ul>
        </Card>
      </Page>
    </>
  );
}
