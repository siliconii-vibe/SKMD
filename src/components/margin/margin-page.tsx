"use client";
import * as React from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Num } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { buildColumns } from "./margin-calc";
import { CodeInput } from "./code-input";
import { MarginSummary } from "./margin-summary";
import { MarginTable } from "./margin-table";
import { MarginToolbar } from "./margin-toolbar";
import { PAGE_SIZE } from "./margin-types";
import { computeStats, viewCodes, type FilterKey, type SortKey } from "./margin-stats";
import { isNum, usePersisted } from "./use-persisted";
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
  const [draft, setDraft] = React.useState<string[] | null>(null); // 입력창의 칩 (null 이면 지난번 저장값)
  const [low, setLow] = usePersisted("mg:low", 15, isNum); // 마진 낮음 기준 %
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<SortKey>("input");
  const [exporting, setExporting] = React.useState(false);

  const cols = React.useMemo(() => buildColumns({ site: pr.site, useBrand: pr.useBrand, showIdeal: pr.showIdeal, colOrder: pr.colOrder }), [pr.site, pr.useBrand, pr.showIdeal, pr.colOrder]);

  const list = draft ?? pr.savedCodes;
  const run = (codes: string[]) => {
    if (!codes.length) { toast("세트코드를 입력해 주세요.", "error"); return; }
    pr.setSavedCodes(codes);
    setFilter("all"); setQuery("");
    void md.loadCodes(codes);
  };

  const lowFrac = low / 100;
  const stats = React.useMemo(() => computeStats(md.codes, md.data, pr.ctx, lowFrac), [md.codes, md.data, pr.ctx, lowFrac]);
  const view = React.useMemo(
    () => viewCodes(md.codes.slice((md.page - 1) * PAGE_SIZE, md.page * PAGE_SIZE), md.data, pr.ctx, { filter, query, sort, low: lowFrac }),
    [md.codes, md.page, md.data, pr.ctx, filter, query, sort, lowFrac],
  );
  const failed = React.useMemo(() => md.codes.filter((c) => md.data[c]?.status === "error"), [md.codes, md.data]);
  const done = stats.ok + stats.error;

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
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="mg-in" className="text-base font-semibold text-text">번들 세트코드</label>
            <span className="text-sm text-muted tabular-nums">{list.length ? `${list.length.toLocaleString()}개` : ""}</span>
            <div className="ml-auto flex items-center gap-2">
              {list.length > 0 && <Button size="sm" variant="ghost" onClick={() => setDraft([])}>모두 지우기</Button>}
              <SettingsBar site={pr.site} onSite={pr.setSite} useBrand={pr.useBrand} onUseBrand={pr.setUseBrand} brandAll={pr.brandAll} onBrandAll={pr.setBrandAll} showIdeal={pr.showIdeal} onShowIdeal={pr.setShowIdeal} low={low} onLow={setLow} />
            </div>
          </div>
          <CodeInput id="mg-in" codes={list} onChange={setDraft} onRun={run} onNote={(m) => toast(m, "info")} tone={(c) => (md.data[c]?.status === "error" ? "error" : "none")} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" loading={md.loading} lockedReason={lockFor(["cms", "sk"])} onClick={() => run(list)}>{md.loading ? "불러오는 중" : "불러와서 계산"}</Button>
            <span className="text-xs text-muted"><kbd className="rounded-tile border border-border bg-surface-2 px-1.5 py-0.5 font-sans">Ctrl / ⌘ + Enter</kbd> 로도 실행합니다. 여러 코드를 한꺼번에 붙여넣어도 됩니다.</span>
          </div>
          {md.loading && (
            <div role="progressbar" aria-label="세트코드 불러오기" aria-valuemin={0} aria-valuemax={stats.total} aria-valuenow={done} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm"><span className="font-semibold text-text"><Num>{done.toLocaleString()}</Num> / <Num>{stats.total.toLocaleString()}</Num>건 완료</span>
                {stats.error > 0 && <span className="text-danger">실패 <Num>{stats.error}</Num>건</span>}</div>
              <div className="h-1.5 overflow-hidden rounded-pill bg-surface-2"><div className="h-full rounded-pill bg-accent transition-[width] duration-(--dur-base)" style={{ width: `${stats.total ? (done / stats.total) * 100 : 0}%` }} /></div>
            </div>
          )}
        </Card>
        <SetQueryCard onJob={md.applyJob} canCalc={md.jobLoaded} calcRunning={md.calcRunning} onCalcAll={() => void md.calcAll()} />
        {md.codes.length === 0 ? (
          <Card>
            <EmptyState small title="아직 계산한 번들이 없습니다" desc="위 입력창에 세트코드를 붙여넣고 [불러와서 계산]을 누르세요. 코드를 모르면 세트코드 전체조회로 한꺼번에 찾을 수 있습니다."
              action={<Button size="sm" onClick={() => setDraft(["VTCM21-anniv2", "VTS24-bw2"])}>예시 코드 넣어 보기</Button>} />
          </Card>
        ) : (
          <>
            <MarginSummary stats={stats} low={low} filter={filter} onFilter={setFilter} />
            {failed.length > 0 && !md.loading && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-danger-soft px-4 py-3 text-sm text-danger">
                <CircleAlert size={16} aria-hidden /><span className="font-semibold">{failed.length}건을 불러오지 못했습니다. 이유는 표의 해당 행에 적혀 있습니다.</span>
                <Button size="sm" variant="danger" className="ml-auto" onClick={() => { setDraft(failed); toast("실패한 코드만 입력창에 담았습니다. 다시 불러와 보세요.", "info"); }}>실패한 코드만 다시 담기</Button>
              </div>
            )}
            <MarginToolbar stats={stats} filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} sort={sort} onSort={setSort}
              onExpandAll={md.expandAll} onCollapseAll={md.collapseAll} onCopy={() => void copyAll()} onDownload={() => void download()} exporting={exporting}
              pageOnly={md.pages > 1 && (filter !== "all" || query !== "" || sort !== "input")} />
            <MarginTable view={view} total={md.codes.length} low={lowFrac} data={md.data} open={md.open} page={md.page} pages={md.pages} onPage={md.setPage}
              cols={cols} ctx={pr.ctx} siteLabel={String(pr.ctx.site)} useBrand={pr.useBrand}
              onToggle={md.toggle} onFill={(cd) => void md.fill(cd)} onExpandAll={md.expandAll} onCollapseAll={md.collapseAll}
              onDeal={(sku) => pr.setDeal({ ...pr.deal, [sku]: !pr.deal[sku] })}
              onPromo={setNum(pr.promo, pr.setPromo)} onBrand={setNum(pr.brand, pr.setBrand)} onMoveCol={moveCol} />
          </>
        )}
        <div className="space-y-1 text-xs text-muted">
          <p>쿠폰적용가 = 할인가 × (1−사이트할인) × (1−브랜드할인). 타임딜을 켜면 쿠폰 없이 할인가 그대로입니다. 지난 28일 매출·판매량은 연동 전이라 비어 있습니다. 행을 누르거나 우클릭하면 구성품을 펼치고 접을 수 있습니다.</p>
          <p className="flex flex-wrap items-center gap-2">표 머리글을 끌어서 열 순서를 바꿀 수 있습니다.
            <Button size="sm" variant="ghost" onClick={() => pr.setColOrder([])}>열 순서 초기화</Button>
          </p>
        </div>
      </Page>
    </>
  );
}
