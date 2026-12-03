"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { ListFilter } from "lucide-react";
import { ApiError, getSetJob, startSetJob } from "@/lib/api";
import { ERR } from "@/shared/errors";
import type { SetJobRow } from "@/shared/types";
import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleGroup } from "@/components/ui/inputs";
import { useToast } from "@/components/ui/toast";
import { BrandCombo } from "./brand-combo";
import { isMode, isSale, usePersisted, type QueryMode, type SaleSel } from "./use-persisted";

const DEFAULT_SALE: SaleSel = { Y: true, N: false };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 전체조회가 끝났을 때 답변에 쓰는 설명 값 */
export type LookupMeta = { skCount: number; brand: string | null; cmsCapped: boolean };
/** 서버가 알려 주는 실제 진행 (단계 이름 · 페이지 n/m) */
export type LookupProgress = { phase: string; done: number; total: number };

type Handlers = {
  onJob: (rows: SetJobRow[], meta: LookupMeta) => void;
  /** 실패했을 때 (토스트는 여기서 이미 띄웠다) */
  onFail: (message: string) => void;
  /** 다른 곳에서 시작해 돌고 있는 작업을 이어 보여 줄 때 */
  onResume: () => void;
};

/** 세트코드 전체조회: 스타일코리안 수기관리 Y ∩ CMS 세트상품. 시작·진행 확인(2초)·옵션을 들고 있고, 진행 표시는 화면이 그린다 */
export function useSetQuery(handlers: Handlers) {
  // 호출한 쪽의 함수는 매 렌더 새로 만들어지므로 ref 로 최신 것만 들고, 진행 확인 루프는 다시 만들지 않는다
  const h = React.useRef(handlers);
  React.useEffect(() => { h.current = handlers; });
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [mode, setMode] = usePersisted<QueryMode>("mg:mode", "all", isMode);
  const [sale, setSale] = usePersisted<SaleSel>("mg:sale", DEFAULT_SALE, isSale);
  const [brandSel, setBrandSel] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [progress, setProgress] = React.useState<LookupProgress | null>(null);
  const alive = React.useRef(true);
  const polling = React.useRef(false);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const poll = React.useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    const fail = (m: string) => { toast(m, "error"); h.current.onFail(m); };
    try {
      while (alive.current) {
        let j;
        try { j = await getSetJob(); } catch (e) { fail(e instanceof Error ? e.message : "서버에 연결할 수 없습니다."); break; }
        if (!alive.current) break;
        if (j.state === "running") setProgress({ phase: j.phase, done: j.done, total: j.total });
        else if (j.state === "error") { fail("실패: " + (ERR[j.err] ?? "알 수 없는 오류")); break; }
        else if (j.state === "done") {
          h.current.onJob(j.rows, { skCount: j.skCount, brand: j.brand, cmsCapped: j.cmsCapped });
          toast(`세트코드 ${j.rows.length.toLocaleString()}건을 찾았습니다.`, "success");
          break;
        } else break;
        await sleep(2000);
      }
    } finally {
      polling.current = false;
      if (alive.current) { setBusy(false); setProgress(null); }
    }
  }, [toast]);

  // 다른 곳에서 시작해 돌고 있는 작업이 있으면 이어서 보여 준다
  React.useEffect(() => {
    let off = false;
    void getSetJob().then((j) => { if (!off && j.state === "running") { setBusy(true); h.current.onResume(); void poll(); } }).catch(() => undefined);
    return () => { off = true; };
  }, [poll]);

  /** 못 시작하는 이유 (없으면 null). 말로 정한 판매중 값(saleOverride)이 있으면 그 값으로 본다 */
  const reasonFor = (saleOverride?: SaleSel | null): string | null => {
    const s = saleOverride ?? sale;
    return lockFor(["cms", "sk"])
      ?? (!s.Y && !s.N ? "판매중 Y 또는 N을 하나 이상 켜 주세요." : null)
      ?? (mode === "brand" && !brandSel ? "브랜드를 입력하고 목록에서 골라 주세요." : null);
  };

  const run = async (saleOverride?: SaleSel | null) => {
    const s = saleOverride ?? sale;
    const onSale = s.Y && s.N ? "all" : s.Y ? "true" : "false";
    setBusy(true); setProgress({ phase: "시작합니다", done: 0, total: 0 });
    try {
      await startSetJob(brandSel !== null && mode === "brand" ? { onSale, brand: brandSel } : { onSale });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "BUSY")) {
        const m = e instanceof Error ? e.message : "시작하지 못했습니다.";
        toast(m, "error"); h.current.onFail(m); setBusy(false); setProgress(null);
        return;
      }
    }
    void poll();
  };

  return { busy, progress, mode, setMode, sale, setSale, brandSel, setBrandSel, reasonFor, run };
}
export type SetQuery = ReturnType<typeof useSetQuery>;

/** 전체조회 옵션 팝오버 (조회 방식 · 브랜드 · 판매중 Y/N). 문장으로 말한 판매중 값은 이번 한 번만 먼저 적용된다 */
export function SetQueryOptions({ q }: { q: SetQuery }) {
  const summary = (q.mode === "brand" ? (q.brandSel ? `브랜드 ${q.brandSel}` : "브랜드별") : "전체") + " · 판매중 " + (q.sale.Y && q.sale.N ? "Y·N" : q.sale.Y ? "Y" : q.sale.N ? "N" : "없음");
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`전체조회 옵션 (${summary})`} title={`전체조회 옵션: ${summary}`}><ListFilter size={15} aria-hidden /></Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" side="bottom" sideOffset={8} className="pop-in z-(--z-portal) w-[min(420px,100vw-32px)] space-y-3 rounded-card border border-border bg-surface p-4 shadow-pop">
          <div className="text-sm font-semibold text-text">세트코드 전체조회 옵션</div>
          <Segmented<QueryMode> sm label="조회 방식" value={q.mode} onChange={q.setMode} options={[{ value: "all", label: "전체조회" }, { value: "brand", label: "브랜드별 조회" }]} />
          {q.mode === "brand" && <BrandCombo selected={q.brandSel} onSelect={q.setBrandSel} />}
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-text">판매중</span>
            <ToggleGroup sm label="판매중" items={(["Y", "N"] as const).map((v) => ({ key: v, label: v, on: q.sale[v], toggle: () => q.setSale({ ...q.sale, [v]: !q.sale[v] }) }))} />
          </div>
          <p className="text-xs leading-[1.55] text-muted">Y·N을 함께 누를 수 있고, 다시 누르면 해제됩니다. 판매중 Y는 어드민 상품관리에서 판매 ON인 상품입니다. 처음에는 몇 분 걸립니다.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
