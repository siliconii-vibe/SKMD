"use client";
import * as React from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Num } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/inputs";
import { useToast } from "@/components/ui/toast";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { buildColumns } from "./margin-calc";
import { MarginTable } from "./margin-table";
import { SetQueryCard } from "./set-query-card";
import { SettingsBar } from "./settings-bar";
import { copyTable, downloadXlsx, fmtCell, fullTable } from "./table-export";
import { useMarginData } from "./use-margin-data";
import { useMarginPrefs } from "./use-margin-prefs";

/** 번들 마진계산기 화면 (/margin) */
export function MarginPage() {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const pr = useMarginPrefs();
  const md = useMarginData();
  const [text, setText] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);

  const cols = React.useMemo(() => buildColumns({ site: pr.site, useBrand: pr.useBrand, showIdeal: pr.showIdeal, colOrder: pr.colOrder }), [pr.site, pr.useBrand, pr.showIdeal, pr.colOrder]);

  const load = () => {
    const list = [...new Set((text ?? pr.savedCodes.join("\n")).split(/[\s,;]+/).map((s) => s.trim()).filter((s) => s && s.length <= 60))];
    pr.setSavedCodes(list);
    void md.loadCodes(list);
  };

  const moveCol = (id: string, to: string, after: boolean) => {
    const order = cols.map((c) => c.id as string).filter((i) => i !== id);
    let at = order.indexOf(to) + (after ? 1 : 0);
    if (at < 0) at = order.length;
    order.splice(at, 0, id);
    pr.setColOrder(order);
  };
  const setNum = (m: Record<string, number>, set: (v: Record<string, number>) => void) => (sku: string, v: number | null) => {
    const next = { ...m };
    if (v === null) delete next[sku]; else next[sku] = v;
    set(next);
  };

  const copyAll = async () => {
    if (!md.codes.length) { toast("복사할 행이 없습니다.", "error"); return; }
    const t = fullTable(cols, md.codes, md.data, pr.ctx);
    try {
      const kind = await copyTable(t.head, t.rows.map((r) => r.map((v, i) => fmtCell(cols[i]?.id ?? "", v))));
      toast(kind === "rich" ? `표 ${t.rows.length}행을 복사했습니다. 엑셀에 붙여넣으세요.` : `표 ${t.rows.length}행을 복사했습니다 (텍스트).`, "success");
    } catch (e) { toast("복사하지 못했습니다: " + (e instanceof Error ? e.message : "알 수 없는 오류"), "error"); }
  };
  const download = async () => {
    if (!md.codes.length) { toast("내려받을 행이 없습니다.", "error"); return; }
    const t = fullTable(cols, md.codes, md.data, pr.ctx);
    setExporting(true);
    try { await downloadXlsx(cols, t.head, t.rows); toast(`${t.rows.length}행을 내려받았습니다.`, "success"); }
    catch (e) { toast("내려받지 못했습니다: " + (e instanceof Error ? e.message : "알 수 없는 오류"), "error"); }
    finally { setExporting(false); }
  };

  return (
    <>
      <PageBar title="번들 마진계산기" back={{ href: "/", label: "홈으로" }}
        description={<>번들 세트코드를 불러와 쿠폰적용가·공급가·마진을 계산합니다. 세트코드를 직접 넣거나 <b>세트코드 전체조회</b>로 한꺼번에 찾고, 행을 누르면 구성품 재고를 펼칩니다.</>}
        facts={md.codes.length ? <span>세트코드 <Num>{md.codes.length.toLocaleString()}</Num>건</span> : undefined} />
      <Page className="space-y-4">
        <SettingsBar site={pr.site} onSite={pr.setSite} useBrand={pr.useBrand} onUseBrand={pr.setUseBrand} brandAll={pr.brandAll} onBrandAll={pr.setBrandAll} showIdeal={pr.showIdeal} onShowIdeal={pr.setShowIdeal} />
        <SetQueryCard onJob={md.applyJob} canCalc={md.jobLoaded} calcRunning={md.calcRunning} onCalcAll={() => void md.calcAll()} />
        <Card className="space-y-3 p-4">
          <label htmlFor="mg-in" className="block text-base font-semibold text-text">번들 세트코드</label>
          <Textarea id="mg-in" rows={3} className="font-mono text-sm" placeholder={"VTCM21-anniv2\nVTS24-bw2   (줄바꿈 또는 쉼표로 여러 개)"}
            value={text ?? pr.savedCodes.join("\n")} onChange={(e) => setText(e.target.value)} />
          <Button variant="primary" loading={md.loading} lockedReason={lockFor(["cms", "sk"])} onClick={load}>불러오기</Button>
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" title="현재 열 순서로 모든 행을 복사합니다 (엑셀에 바로 붙여넣기)" onClick={() => void copyAll()}><Copy size={13} aria-hidden />표 복사</Button>
          <Button size="sm" loading={exporting} title="현재 열 순서로 모든 행을 엑셀(.xlsx)로 내려받습니다" onClick={() => void download()}><Download size={13} aria-hidden />엑셀 다운로드</Button>
        </div>
        <MarginTable codes={md.codes} data={md.data} open={md.open} page={md.page} pages={md.pages} onPage={md.setPage}
          cols={cols} ctx={pr.ctx} siteLabel={String(pr.ctx.site)} useBrand={pr.useBrand}
          onToggle={md.toggle} onFill={(cd) => void md.fill(cd)} onExpandAll={md.expandAll} onCollapseAll={md.collapseAll}
          onDeal={(sku) => pr.setDeal({ ...pr.deal, [sku]: !pr.deal[sku] })}
          onPromo={setNum(pr.promo, pr.setPromo)} onBrand={setNum(pr.brand, pr.setBrand)} onMoveCol={moveCol} />
        <div className="space-y-1 text-xs text-muted">
          <p>쿠폰적용가 = 할인가 × (1−사이트할인) × (1−브랜드할인). 브랜드할인 열은 비워 두면 공통 %가 적용되고, 번들마다 따로 입력할 수도 있습니다. 타임딜을 켜면 쿠폰 없이 할인가 그대로입니다. 지난 28일 매출·판매량은 연동 전이라 비어 있습니다. 행을 누르거나 우클릭하면 구성품 재고를 펼치고 접을 수 있습니다.</p>
          <p className="flex flex-wrap items-center gap-2">표 머리글을 끌어서 열 순서를 바꿀 수 있습니다.
            <Button size="sm" variant="ghost" onClick={() => pr.setColOrder([])}>열 순서 초기화</Button>
          </p>
        </div>
      </Page>
    </>
  );
}
