"use client";
import * as React from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useSession } from "@/components/session-provider";
import { dismissJob, listJobs, startBundleJob } from "@/lib/api";
import type { JobView } from "@/shared/types";

// 백그라운드 작업(번들 시험 입력·등록): 요청을 붙잡지 않는다. 사용자는 화면을 옮겨 다니고, 끝나면 토스트와 브라우저 알림을 받는다.
// 번들 시험 입력이 끝나면 확인창([등록])으로 사람이 확인한 경우에만 실제 등록 작업을 시작한다.
type Ctx = {
  jobs: JobView[];
  start: (cd: string) => void;
  /** 시험 입력을 마친 작업의 실제 등록 확인창을 연다 */
  confirmSubmit: (job: JobView) => void;
  dismiss: (id: string) => void;
  busy: boolean;
  busyCd: string | null;
};
const JobsCtx = React.createContext<Ctx>({ jobs: [], start: () => undefined, confirmSubmit: () => undefined, dismiss: () => undefined, busy: false, busyCd: null });
export const useJobs = (): Ctx => React.useContext(JobsCtx);
/** 이전 이름 호환: 버튼들이 쓰는 번들 실행기 */
export const useBundleRunner = (): Pick<Ctx, "start" | "busy" | "busyCd"> => { const c = useJobs(); return { start: c.start, busy: c.busy, busyCd: c.busyCd }; };

const label = (j: JobView) => `${j.cd} ${j.submit ? "등록" : "시험 입력"}`;
const onoff = (v: string | null | undefined) => (v === "true" ? "ON" : "OFF");
const won = (n: number | "") => (n === "" ? "" : "₩" + Number(n).toLocaleString("ko-KR"));

function notify(title: string, body: string): void {
  try { if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) new Notification(title, { body }); } catch { /* 알림 불가 */ }
}

export function JobsProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [jobs, setJobs] = React.useState<JobView[]>([]);
  const [confirm, setConfirm] = React.useState<JobView | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const prev = React.useRef<Map<string, JobView["state"]>>(new Map());
  const first = React.useRef(true);

  const apply = React.useCallback((list: JobView[]) => {
    setJobs(list);
    for (const j of list) {
      const was = prev.current.get(j.id);
      if (!first.current && was === "running" && j.state !== "running") {
        // 끝난 순간 한 번만 알린다: 토스트 + (허락돼 있고 탭이 가려져 있으면) 브라우저 알림
        if (j.state === "error") {
          toast(j.error?.message ?? "작업에 실패했습니다.", "error", { title: `${label(j)} 실패`, action: { label: "작업 목록 보기", onClick: () => document.getElementById("jobs-chip")?.click() } });
          notify(`${label(j)} 실패`, j.error?.message ?? "");
        } else {
          (j.result?.warn ?? []).forEach((w) => toast(w, "info", { title: "주의", ms: 9000 }));
          toast(j.summary ?? "작업을 마쳤습니다.", "success", j.submit ? { title: `${label(j)} 완료`, action: { label: "상품 보기", href: `/detail/${encodeURIComponent(j.cd)}` } } : { title: `${label(j)} 완료`, action: { label: "등록 확인", onClick: () => setConfirm(j) } });
          notify(`${label(j)} 완료`, j.summary ?? "");
        }
      }
      prev.current.set(j.id, j.state);
    }
    first.current = false;
  }, [toast]);

  const refresh = React.useCallback(async () => { try { apply((await listJobs()).jobs); } catch { /* 다음 주기에 */ } }, [apply]);
  const running = jobs.some((j) => j.state === "running");
  React.useEffect(() => {
    const t0 = setTimeout(() => void refresh(), 0);
    const t = setInterval(() => void refresh(), running ? 3000 : 20000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [refresh, running]);

  const start = React.useCallback((cd: string) => {
    const lock = lockFor(["cms", "sk"]);
    if (lock) { toast(lock, "info", { title: "지금은 할 수 없습니다" }); return; }
    // 브라우저 알림 허락은 사용자의 클릭(이 함수)에서만 묻는다. 거절돼도 토스트로 알린다.
    try { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); } catch { /* 불가 */ }
    startBundleJob(cd, { submit: false })
      .then(({ job }) => { toast(`${cd} 시험 입력을 시작했습니다. 몇 분 걸리며 화면을 옮겨 다녀도 됩니다. 끝나면 알려 드립니다.`, "info", { title: "백그라운드 작업" }); setJobs((l) => [job, ...l]); prev.current.set(job.id, "running"); })
      .catch((e: unknown) => toast(e instanceof Error ? e.message : "작업을 시작하지 못했습니다.", "error"));
  }, [lockFor, toast]);

  const submit = async () => {
    if (!confirm) return;
    setSubmitting(true);
    try {
      const { job } = await startBundleJob(confirm.cd, { submit: true });
      setJobs((l) => [job, ...l]); prev.current.set(job.id, "running");
      toast(`${confirm.cd} 등록을 시작했습니다. 끝나면 알려 드립니다.`, "info", { title: "백그라운드 작업" });
      setConfirm(null);
    } catch (e) { toast(e instanceof Error ? e.message : "등록을 시작하지 못했습니다.", "error"); }
    finally { setSubmitting(false); }
  };

  const dismiss = React.useCallback((id: string) => { setJobs((l) => l.filter((j) => j.id !== id)); void dismissJob(id).catch(() => undefined); }, []);
  const busyCd = jobs.find((j) => j.state === "running")?.cd ?? null;
  const value = React.useMemo(() => ({ jobs, start, confirmSubmit: setConfirm, dismiss, busy: running, busyCd }), [jobs, start, dismiss, running, busyCd]);
  const r = confirm?.result;

  return (
    <JobsCtx.Provider value={value}>
      {children}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => { if (!o && !submitting) setConfirm(null); }} title="스타일코리안에 실제로 등록할까요?" confirmLabel="등록" onConfirm={() => void submit()} busy={submitting}>
        {r && confirm && (
          <>
            <p><b className="font-bold text-text">{confirm.cd}</b> 번들의 시험 입력을 마쳤습니다. 스타일코리안 등록 화면에는 값만 채웠고 <b className="font-bold text-text">아직 등록하지 않았습니다.</b></p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-control border border-border bg-surface-2 p-3 text-sm">
              <dt className="text-muted">상품명</dt><dd className="font-semibold text-text">{r.name}</dd>
              <dt className="text-muted">브랜드</dt><dd className="text-text">{r.brand}</dd>
              <dt className="text-muted">판매가·시중가</dt><dd className="text-text tabular-nums">{won(r.price)} · {won(r.cust)}</dd>
              <dt className="text-muted">재고</dt><dd className="text-text tabular-nums">{String(r.stock)}{r.stockBy ? ` (기준: ${r.stockBy})` : ""}</dd>
              {r.form && (<><dt className="text-muted">스위치</dt><dd className="text-text">판매 {onoff(r.form.sale)} · 노출 {onoff(r.form.show)} · 수기재고 {onoff(r.form.manual)}</dd></>)}
            </dl>
            <p>[등록]을 누르면 같은 입력을 다시 만들어 등록 버튼까지 누릅니다(약 2분 반, 백그라운드). 되돌릴 수 없는 동작입니다.</p>
          </>
        )}
      </ConfirmDialog>
    </JobsCtx.Provider>
  );
}
