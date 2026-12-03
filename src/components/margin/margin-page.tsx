"use client";
import * as React from "react";
import { ClipboardPaste, FileSpreadsheet, ListTree, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Num } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { buildColumns } from "./margin-calc";
import { CommandBar } from "./command-bar";
import { MarginCards } from "./margin-cards";
import { MarginDetail } from "./margin-detail";
import { MarginGrid } from "./margin-grid";
import { Kbd } from "./margin-parts";
import { MarginSummary } from "./margin-summary";
import { PAGE_SIZE } from "./margin-types";
import { computeStats, viewCodes, type FilterKey, type SortKey } from "./margin-stats";
import { SetQuery } from "./set-query";
import { SettingsBar } from "./settings-bar";
import { copyTable, downloadXlsx, fmtCell, fullTable } from "./table-export";
import { useMarginData } from "./use-margin-data";
import { useMarginPrefs } from "./use-margin-prefs";

/** 표·상세가 화면 높이를 넘지 않게: 넘으면 안에서 스크롤한다 */
const MAX_H = "max-h-[calc(100dvh-var(--topbar-h)-var(--pagebar-h)-var(--space-8))]";

/** 어디서든 `/` 를 누르면 입력창으로 (다른 입력칸에 글을 쓰는 중에는 건드리지 않는다) */
function useSlashFocus(ref: React.RefObject<HTMLTextAreaElement | null>) {
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      ref.current?.focus();
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [ref]);
}

/** 번들 마진계산기 화면 (/margin): 명령 바 → 요약 줄 → 데이터 그리드 + 오른쪽 상세 */
export function MarginPage() {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const pr = useMarginPrefs();
  const md = useMarginData();
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = React.useState<string[] | null>(null); // 입력창의 칩 (null 이면 지난번 저장값)
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<SortKey>("input");
  const [exporting, setExporting] = React.useState(false);
  const [sel, setSel] = React.useState<string | null>(null);
  const wide = useMedia("(min-width: 1024px)"); // 상세를 표 옆에 붙일 수 있는 폭
  const table = useMedia("(min-width: 768px)"); // 그 아래는 카드 목록
  useSlashFocus(inputRef);

  const cols = React.useMemo(() => buildColumns({ site: pr.site, useBrand: pr.useBrand, showIdeal: pr.showIdeal, colOrder: pr.colOrder }), [pr.site, pr.useBrand, pr.showIdeal, pr.colOrder]);

  const list = draft ?? pr.savedCodes;
  const run = (codes: string[]) => {
    if (!codes.length) { toast("세트코드를 입력해 주세요.", "error"); return; }
    pr.setSavedCodes(codes);
    setFilter("all"); setQuery(""); setSel(null);
    void md.loadCodes(codes);
  };

  const stats = React.useMemo(() => computeStats(md.codes, md.data, pr.ctx), [md.codes, md.data, pr.ctx]);
  const view = React.useMemo(
    () => viewCodes(md.codes.slice((md.page - 1) * PAGE_SIZE, md.page * PAGE_SIZE), md.data, pr.ctx, { filter, query, sort }),
    [md.codes, md.page, md.data, pr.ctx, filter, query, sort],
  );
  const failed = React.useMemo(() => md.codes.filter((c) => md.data[c]?.status === "error"), [md.codes, md.data]);

  const select = (cd: string | null) => { setSel(cd); if (cd) void md.fill(cd); };
  const at = sel ? view.indexOf(sel) : -1;
  const prevCd = at > 0 ? view[at - 1] : undefined;
  const nextCd = at >= 0 ? view[at + 1] : undefined;

  const moveCol = (id: string, to: string, after: boolean) => {
    const order = cols.map((c) => c.id as string).filter((i) => i !== id);
    let pos = order.indexOf(to) + (after ? 1 : 0);
    if (pos < 0) pos = order.length;
    order.splice(pos, 0, id);
    pr.setColOrder(order);
  };
  const setNum = (m: Record<string, number>, set: (v: Record<string, number>) => void) => (sku: string, v: number | null) => {
    const next = { ...m };
    if (v === null) delete next[sku]; else next[sku] = v;
    set(next);
  };
  const onDeal = (sku: string) => pr.setDeal({ ...pr.deal, [sku]: !pr.deal[sku] });
  const onPromo = setNum(pr.promo, pr.setPromo);
  const onBrand = setNum(pr.brand, pr.setBrand);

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

  const hasResult = md.codes.length > 0;
  const bar = (
    <CommandBar codes={list} onChange={setDraft} onRun={run} tone={(c) => (md.data[c]?.status === "error" ? "error" : "none")} onNote={(m) => toast(m, "info")}
      inputRef={inputRef} compact={hasResult} loading={md.loading} lockedReason={lockFor(["cms", "sk"])}
      footer={
        <>
          {list.length === 0
            ? <Button size="sm" variant="ghost" onClick={() => { setDraft(["VTCM21-anniv2", "VTS24-bw2"]); inputRef.current?.focus(); }}>예시 넣기</Button>
            : <Button size="sm" variant="ghost" onClick={() => { setDraft([]); inputRef.current?.focus(); }}>모두 지우기</Button>}
          {list.length > 0 && <span className="text-xs text-muted"><Num>{list.length.toLocaleString()}</Num>개</span>}
          <span aria-hidden className="mx-1 h-4 w-px bg-border-strong" />
          <SetQuery onJob={md.applyJob} canCalc={md.jobLoaded} calcRunning={md.calcRunning} onCalcAll={() => void md.calcAll()} />
        </>
      } />
  );

  return (
    <>
      <PageBar title="번들 마진계산기" back={{ href: "/", label: "홈으로" }}
        description={<>번들 세트코드를 불러와 쿠폰적용가·공급가·마진을 계산합니다. 세트코드를 직접 넣거나 <b>세트코드 전체조회</b>로 한꺼번에 찾고, 행을 누르면 오른쪽에 구성품과 재고가 나옵니다.</>}
        facts={hasResult ? <span>세트코드 <Num>{md.codes.length.toLocaleString()}</Num>건</span> : undefined}
        actions={<SettingsBar site={pr.site} onSite={pr.setSite} useBrand={pr.useBrand} onUseBrand={pr.setUseBrand} brandAll={pr.brandAll} onBrandAll={pr.setBrandAll} showIdeal={pr.showIdeal} onShowIdeal={pr.setShowIdeal} />} />
      <Page className="space-y-3">
        {!hasResult ? (
          <div className="mx-auto flex max-w-3xl flex-col gap-6 pt-12 max-md:pt-4">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl leading-tight font-bold text-text">세트코드를 넣고 마진을 확인하세요</h2>
              <p className="text-base text-muted">여러 개를 한꺼번에 붙여넣어도 됩니다. 코드를 모르면 아래 전체조회로 찾을 수 있습니다.</p>
            </div>
            {bar}
            <ul className="grid gap-3 text-sm text-text-2 sm:grid-cols-3">
              <li className="flex items-start gap-2"><ClipboardPaste size={16} className="mt-0.5 text-muted" aria-hidden />엑셀·메신저에서 복사한 코드를 그대로 붙여넣습니다.</li>
              <li className="flex items-start gap-2"><ListTree size={16} className="mt-0.5 text-muted" aria-hidden />행을 누르면 구성품·재고·적정재고 근거가 오른쪽에 열립니다.</li>
              <li className="flex items-start gap-2"><FileSpreadsheet size={16} className="mt-0.5 text-muted" aria-hidden />결과는 표 복사나 엑셀로 바로 가져갑니다.</li>
            </ul>
            {table && (
              <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5"><Search size={12} aria-hidden /><Kbd>/</Kbd> 입력창으로 이동</span>
                <span className="inline-flex items-center gap-1.5"><Kbd>Ctrl</Kbd>/<Kbd>⌘</Kbd> + <Kbd>Enter</Kbd> 불러오기</span>
                <span className="inline-flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> 행 이동 · <Kbd>Enter</Kbd> 상세</span>
              </p>
            )}
          </div>
        ) : (
          <>
            {bar}
            <MarginSummary stats={stats} loading={md.loading} showIdeal={pr.showIdeal} filter={filter} onFilter={setFilter} query={query} onQuery={setQuery} sort={sort} onSort={setSort}
              onCopy={() => void copyAll()} onDownload={() => void download()} exporting={exporting} onResetCols={() => pr.setColOrder([])}
              pageOnly={md.pages > 1 && (filter !== "all" || query !== "" || sort !== "input")}
              onRetryFailed={failed.length > 0 && !md.loading ? () => { setDraft(failed); toast("실패한 코드만 입력창에 담았습니다. 다시 불러와 보세요.", "info"); } : null} />
            <div className="flex items-start gap-3">
              {table ? (
                <MarginGrid className={cn("min-w-0 flex-1", MAX_H)} view={view} total={md.codes.length} data={md.data} page={md.page} pages={md.pages} onPage={md.setPage}
                  cols={cols} ctx={pr.ctx} siteLabel={String(pr.ctx.site)} useBrand={pr.useBrand} selected={sel} onSelect={select}
                  onDeal={onDeal} onPromo={onPromo} onBrand={onBrand} onMoveCol={moveCol} />
              ) : (
                <div className="min-w-0 flex-1">
                  <MarginCards view={view} total={md.codes.length} data={md.data} page={md.page} pages={md.pages} onPage={md.setPage} ctx={pr.ctx} onSelect={select} />
                </div>
              )}
              {sel && (
                <MarginDetail className={MAX_H} code={sel} entry={md.data[sel]} mobile={!wide} ctx={pr.ctx} onDeal={onDeal} onPromo={onPromo} onBrand={onBrand} onFill={(cd) => void md.fill(cd)}
                  onClose={() => setSel(null)} onPrev={prevCd ? () => select(prevCd) : null} onNext={nextCd ? () => select(nextCd) : null} />
              )}
            </div>
            <p className="text-xs text-muted">지난 28일 매출·판매량은 연동 전이라 비어 있습니다. 표는 드래그해서 복사할 수 있습니다.</p>
          </>
        )}
      </Page>
    </>
  );
}
