"use client";
import * as React from "react";
import { PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, type Col } from "@/components/ui/data-table";
import { Modal } from "@/components/ui/dialog";
import { EmptyState, SkeletonBlock } from "@/components/ui/misc";
import { useBundleRunner } from "@/components/jobs-provider";
import { useSession } from "@/components/session-provider";
import { useToast } from "@/components/ui/toast";
import { getCmps } from "@/lib/api";
import type { CmpsRow } from "@/shared/types";

const CMPS: Col<CmpsRow>[] = [
  { key: "prod_cd", label: "상품코드" }, { key: "prod_nm", label: "상품명" }, { key: "qty", label: "수량", num: true }, { key: "mnuf_nm", label: "제조사" }, { key: "brand_nm", label: "브랜드" },
  { key: "line_nm", label: "라인" }, { key: "class1_nm", label: "기능구분1" }, { key: "class2_nm", label: "기능구분2" }, { key: "weight", label: "중량 (g)", num: true }, { key: "price", label: "소비자가격", num: true },
];

/** 상품구성 모달: 열리면 CMS 에서 구성품을 읽는다. [번들 미리보기]는 미리보기 → 등록 확인창 흐름을 탄다. */
export function CmpsModal({ cd, open, onOpenChange }: { cd: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { toast } = useToast();
  const { start, busy, busyCd } = useBundleRunner();
  const { lockFor } = useSession();
  const [rows, setRows] = React.useState<CmpsRow[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    let alive = true;
    setTimeout(() => { if (alive) { setRows(null); setFailed(false); } }, 0);
    getCmps(cd)
      .then((d) => { if (alive) { setRows(d.rows); toast(`구성 상품 ${d.rows.length}건을 불러왔습니다.`, "success"); } })
      .catch((e: unknown) => { if (alive) { setFailed(true); toast(e instanceof Error ? e.message : "상품구성을 불러오지 못했습니다.", "error"); } });
    return () => { alive = false; };
  }, [open, cd, toast]);

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="xl" title={`상품구성 · ${cd}`} subtitle={rows ? `${rows.length}건` : undefined}
      footer={<>
        <Button variant="primary" onClick={() => start(cd)} loading={busyCd === cd} disabled={busy && busyCd !== cd} lockedReason={lockFor(["cms", "sk"])}
          title="번들 정보를 모두 만들어 미리 보여 줍니다(저장 안 함). 미리보기에서 [등록]과 확인창을 거쳐야 실제로 등록됩니다."><PackagePlus size={15} aria-hidden />번들 미리보기</Button>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>닫기</Button>
      </>}>
      {failed ? <EmptyState small tone="rose" role="alert" title="불러오지 못했어요" desc="잠시 뒤 다시 시도해 주세요." />
        : !rows ? <SkeletonBlock rows={5} label="상품구성을 불러오는 중입니다" />
        : rows.length === 0 ? <EmptyState small tone="slate" title="등록된 구성 상품이 없어요" />
        : <DataTable cols={CMPS} rows={rows} rowKey={(r) => r.prod_cd} storageKey="cmps" minWidth={960} />}
    </Modal>
  );
}
