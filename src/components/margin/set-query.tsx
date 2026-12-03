"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown } from "lucide-react";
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

type Props = { onJob: (rows: SetJobRow[]) => void; canCalc: boolean; calcRunning: boolean; onCalcAll: () => void };

/** 세트코드 전체조회: 스타일코리안 수기관리 Y ∩ CMS 세트상품을 한꺼번에 찾는다. 명령 바 아래 한 줄에 놓이고, 진행 상황은 줄 끝에 한 문장으로 보인다 */
export function SetQuery({ onJob, canCalc, calcRunning, onCalcAll }: Props) {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [mode, setMode] = usePersisted<QueryMode>("mg:mode", "all", isMode);
  const [sale, setSale] = usePersisted<SaleSel>("mg:sale", DEFAULT_SALE, isSale);
  const [brandSel, setBrandSel] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [prog, setProg] = React.useState("");
  const alive = React.useRef(true);
  const polling = React.useRef(false);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // 2초마다 진행 상태를 물어 문구를 바꾸고, 끝나면 표에 채운다
  const poll = React.useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      while (alive.current) {
        let j;
        try { j = await getSetJob(); } catch (e) {
          const m = e instanceof Error ? e.message : "서버에 연결할 수 없습니다.";
          setProg(m); toast(m, "error"); break;
        }
        if (!alive.current) break;
        if (j.state === "running") setProg(j.phase + (j.total ? ` (${j.done}/${j.total} 페이지)` : "") + " …");
        else if (j.state === "error") { const m = "실패: " + (ERR[j.err] ?? "알 수 없는 오류"); setProg(m); toast(m, "error"); break; }
        else if (j.state === "done") {
          onJob(j.rows);
          setProg(`${j.brand ? "[" + j.brand + "] " : ""}스타일코리안 수기관리 상품 ${j.skCount.toLocaleString()}건 중 CMS 세트상품 ${j.rows.length.toLocaleString()}건` + (j.cmsCapped ? " (CMS 조회 한도로 일부 누락 가능)" : "") + ". 행을 누르면 공급가·마진·구성품을 불러옵니다.");
          toast(`세트코드 ${j.rows.length.toLocaleString()}건을 찾았습니다.`, "success");
          break;
        } else break;
        await sleep(2000);
      }
    } finally {
      polling.current = false;
      if (alive.current) setBusy(false);
    }
  }, [onJob, toast]);

  // 다른 곳에서 시작해 돌고 있는 작업이 있으면 이어서 보여 준다
  React.useEffect(() => {
    let off = false;
    void getSetJob().then((j) => { if (!off && j.state === "running") { setBusy(true); void poll(); } }).catch(() => undefined);
    return () => { off = true; };
  }, [poll]);

  const run = async () => {
    const onSale = sale.Y && sale.N ? "all" : sale.Y ? "true" : "false";
    setBusy(true); setProg("시작합니다 …");
    try {
      await startSetJob(brandSel !== null && mode === "brand" ? { onSale, brand: brandSel } : { onSale });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "BUSY")) {
        const m = e instanceof Error ? e.message : "시작하지 못했습니다.";
        setProg(m); toast(m, "error"); setBusy(false);
        return;
      }
    }
    void poll();
  };

  const runReason = lockFor(["cms", "sk"])
    ?? (!sale.Y && !sale.N ? "판매중 Y 또는 N을 하나 이상 켜 주세요." : null)
    ?? (mode === "brand" && !brandSel ? "브랜드를 입력하고 목록에서 골라 주세요." : null);

  const summary = (mode === "brand" ? (brandSel ? `브랜드 ${brandSel}` : "브랜드별") : "전체") + " · 판매중 " + (sale.Y && sale.N ? "Y·N" : sale.Y ? "Y" : sale.N ? "N" : "없음");

  return (
    <>
      <span className="inline-flex items-center">
        <Button size="sm" variant="secondary" className="rounded-r-none" loading={busy} lockedReason={runReason} title="스타일코리안 수기관리 Y이면서 CMS 세트상품인 코드를 모두 찾습니다" onClick={() => void run()}>{mode === "brand" ? "브랜드 조회" : "세트코드 전체조회"}</Button>
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button size="icon-sm" variant="secondary" className="-ml-px rounded-l-none" aria-label={`조회 옵션 (${summary})`} title={`조회 옵션: ${summary}`}><ChevronDown size={13} aria-hidden /></Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="start" sideOffset={6} className="pop-in z-(--z-portal) w-[min(420px,100vw-32px)] space-y-3 rounded-card border border-border bg-surface p-4 shadow-pop">
              <div className="text-sm font-semibold text-text">세트코드 전체조회 옵션</div>
              <Segmented<QueryMode> sm label="조회 방식" value={mode} onChange={setMode} options={[{ value: "all", label: "전체조회" }, { value: "brand", label: "브랜드별 조회" }]} />
              {mode === "brand" && <BrandCombo selected={brandSel} onSelect={setBrandSel} />}
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-text">판매중</span>
                <ToggleGroup sm label="판매중" items={(["Y", "N"] as const).map((v) => ({ key: v, label: v, on: sale[v], toggle: () => setSale({ ...sale, [v]: !sale[v] }) }))} />
              </div>
              <p className="text-xs leading-[1.55] text-muted">Y·N을 함께 누를 수 있고, 다시 누르면 해제됩니다. 판매중 Y는 어드민 상품관리에서 판매 ON인 상품입니다. 처음에는 몇 분 걸립니다.</p>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </span>
      <span className="text-xs text-muted">{summary}</span>
      {canCalc && <Button size="sm" variant="outline" lockedReason={lockFor(["cms", "sk"])} onClick={onCalcAll}>{calcRunning ? "중지" : "전체 계산"}</Button>}
      {prog && <p role="status" aria-live="polite" className="basis-full pt-1 text-xs text-text-2">{prog}</p>}
    </>
  );
}
