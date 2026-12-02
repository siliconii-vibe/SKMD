"use client";
import * as React from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/misc";
import { runBundle } from "@/lib/api";
import type { BundleResponse } from "@/shared/types";

// 번들 시험 입력 → 확인창 → 실제 등록. 실제 등록(submit)은 사람이 확인창에서 [등록]을 눌렀을 때만 보낸다.
// 시험 입력은 스타일코리안 등록 화면에 값만 채우고 저장하지 않는다(탭은 닫힌다).
type Phase = { cd: string; kind: "dry" | "submit"; startedAt: number } | null;
type Ctx = { start: (cd: string) => void; busyCd: string | null; busy: boolean };
const RunnerCtx = React.createContext<Ctx>({ start: () => undefined, busyCd: null, busy: false });
export const useBundleRunner = (): Ctx => React.useContext(RunnerCtx);

const STAGES: [number, string][] = [
  [0, "구성 확인 (CMS 상품구성)"], [10, "구성품 읽기 (스타일코리안 어드민)"], [70, "재고 산정 (CMS 가용재고·판매량)"], [90, "썸네일 만들기"], [105, "스타일코리안 등록 화면에 입력"],
];
const stageAt = (sec: number) => STAGES.reduce((a, s) => (sec >= s[0] ? s[1] : a), STAGES[0]?.[1] ?? "");
const onoff = (v: string | null | undefined) => (v === "true" ? "ON" : "OFF");
const won = (n: number | "") => (n === "" ? "" : "₩" + Number(n).toLocaleString("ko-KR"));

export function useElapsed(startedAt: number | null): number {
  const [sec, setSec] = React.useState(0);
  React.useEffect(() => {
    if (startedAt == null) return;
    const tick = () => setSec(Math.floor((Date.now() - startedAt) / 1000));
    const t0 = setTimeout(tick, 0);
    const t = setInterval(tick, 5000); // 초 단위 카운터는 그리지 않는다 — 단계 문구와 분 단위 경과만 쓴다
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [startedAt]);
  return startedAt == null ? 0 : sec;
}

/** 긴 작업 안내: 진행 단계 문구 + 분 단위 경과 (초 단위로 바뀌는 카운터는 두지 않는다) */
export function LongTaskNotice({ startedAt, label, typical, stages }: { startedAt: number; label: string; typical: string; stages?: [number, string][] }) {
  const sec = useElapsed(startedAt);
  const st = stages ?? STAGES;
  const stage = st.reduce((a, s) => (sec >= s[0] ? s[1] : a), st[0]?.[1] ?? "");
  const clock = new Date(startedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return (
    <div role="status" aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-border bg-surface px-4 py-3 text-sm">
      <Badge tone="info">{label}</Badge>
      <span className="font-semibold text-text">{stage}</span>
      <span className="text-muted">{clock} 시작 · 보통 {typical} 걸립니다{sec >= 60 ? ` · 경과 ${Math.floor(sec / 60)}분 이상` : ""}{sec >= 20 ? " · 오래 걸릴 수 있습니다" : ""}</span>
    </div>
  );
}

export function BundleRunnerProvider({ children, lock }: { children: React.ReactNode; lock?: string | null | undefined }) {
  const { toast } = useToast();
  const [phase, setPhase] = React.useState<Phase>(null);
  const [done, setDone] = React.useState<{ cd: string; res: BundleResponse } | null>(null);
  const [confirmBusy, setConfirmBusy] = React.useState(false);

  const warn = (res: BundleResponse) => res.warn.forEach((w) => toast(w, "info", { title: "주의", ms: 9000 }));

  const start = React.useCallback((cd: string) => {
    if (lock) { toast(lock, "info", { title: "지금은 할 수 없습니다" }); return; }
    if (phase || confirmBusy) return;
    setPhase({ cd, kind: "dry", startedAt: Date.now() });
    runBundle(cd, { submit: false })
      .then((res) => {
        warn(res);
        toast(`번들 시험 입력 완료(등록은 하지 않았습니다) · ${res.name}`, "success");
        setDone({ cd, res });
      })
      .catch((e: unknown) => toast(e instanceof Error ? e.message : "번들 시험 입력에 실패했습니다.", "error"))
      .finally(() => setPhase(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock, phase, confirmBusy, toast]);

  const submit = async () => {
    if (!done) return;
    setConfirmBusy(true);
    setPhase({ cd: done.cd, kind: "submit", startedAt: Date.now() });
    try {
      const r = await runBundle(done.cd, { submit: true });
      warn(r);
      toast(`${r.sku} 등록 완료 (상품번호 ${r.id ?? "확인 필요"}) · ${r.name} · ${won(r.price)} · 재고 ${r.stock}`, "success", { ms: 9000 });
      setDone(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "등록하지 못했습니다.", "error");
    } finally {
      setConfirmBusy(false);
      setPhase(null);
    }
  };

  const value = React.useMemo(() => ({ start, busyCd: phase?.cd ?? null, busy: !!phase }), [start, phase]);
  const r = done?.res;
  return (
    <RunnerCtx.Provider value={value}>
      {phase && (
        <div className="mb-4">
          <LongTaskNotice startedAt={phase.startedAt} label={phase.kind === "dry" ? `${phase.cd} 시험 입력 중` : `${phase.cd} 등록 중`} typical="2분 반 안팎" />
        </div>
      )}
      {children}
      <ConfirmDialog
        open={!!done} onOpenChange={(o) => { if (!o && !confirmBusy) setDone(null); }}
        title="스타일코리안에 실제로 등록할까요?" confirmLabel="등록" onConfirm={() => void submit()} busy={confirmBusy}>
        {r && (
          <>
            <p><b className="font-bold text-text">{done?.cd}</b> 번들의 시험 입력을 마쳤습니다. 스타일코리안 등록 화면에는 값만 채웠고 <b className="font-bold text-text">아직 등록하지 않았습니다.</b></p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-control border border-border bg-surface-2 p-3 text-sm">
              <dt className="text-muted">상품명</dt><dd className="font-semibold text-text">{r.name}</dd>
              <dt className="text-muted">브랜드</dt><dd className="text-text">{r.brand}</dd>
              <dt className="text-muted">판매가·시중가</dt><dd className="text-text tabular-nums">{won(r.price)} · {won(r.cust)}</dd>
              <dt className="text-muted">재고</dt><dd className="text-text tabular-nums">{String(r.stock)}{r.stockBy ? ` (기준: ${r.stockBy})` : ""}</dd>
              {r.form && (<><dt className="text-muted">스위치</dt><dd className="text-text">판매 {onoff(r.form.sale)} · 노출 {onoff(r.form.show)} · 수기재고 {onoff(r.form.manual)}</dd></>)}
            </dl>
            <p>[등록]을 누르면 같은 입력을 다시 만들어 등록 버튼까지 누릅니다(약 2분 반). 되돌릴 수 없는 동작입니다.</p>
          </>
        )}
      </ConfirmDialog>
    </RunnerCtx.Provider>
  );
}
export { stageAt };
