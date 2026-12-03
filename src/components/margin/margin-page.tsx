"use client";
import * as React from "react";
import { SkeletonBlock } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { useMedia } from "@/hooks/use-media";
import { ControlBar, EmptyDash } from "./dash-controls";
import { KpiRow } from "./dash-kpi";
import { buildColumns } from "./margin-calc";
import { MarginCards } from "./margin-cards";
import { buildFacts } from "./margin-facts";
import { MarginGrid } from "./margin-grid";
import { viewCodes, type FilterKey, type SortKey } from "./margin-stats";
import { PAGE_SIZE } from "./margin-types";
import { parseCodes } from "./parse-codes";
import { ResultTools } from "./result-tools";
import { SetQueryOptions, useSetQuery, type LookupMeta } from "./set-query";
import { SettingsBar } from "./settings-bar";
import { copyTable, downloadXlsx, fmtCell, fullTable } from "./table-export";
import { useMarginData } from "./use-margin-data";
import { useMarginPrefs } from "./use-margin-prefs";

/** 예시 번들코드 */
const EXAMPLE = "VTCM21-anniv2 VTS24-bw2";
const SALE_Y = { Y: true, N: false } as const;

/** 번들 마진계산기 (/margin): 컨트롤 바 → KPI → 데이터 표. 계산은 기존 calcRow 결과만 모아 보여 준다 */
export function MarginPage() {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const pr = useMarginPrefs();
  const md = useMarginData();
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState("");
  const [filter, setFilter] = React.useState<FilterKey>("all");
  const [sort, setSort] = React.useState<SortKey>("input");
  const [query, setQuery] = React.useState("");
  const [localPage, setLocalPage] = React.useState(1);
  const [open, setOpen] = React.useState<ReadonlySet<string>>(() => new Set()); // 펼쳐 둔 행 (엑셀의 행 그룹 펼치기처럼)
  const [exporting, setExporting] = React.useState(false);
  const [meta, setMeta] = React.useState<LookupMeta | null>(null);
  const table = useMedia("(min-width: 768px)"); // 그 아래는 카드 목록

  const cols = React.useMemo(() => buildColumns({ site: pr.site, useBrand: pr.useBrand, showIdeal: pr.showIdeal, colOrder: pr.colOrder }), [pr.site, pr.useBrand, pr.showIdeal, pr.colOrder]);
  const facts = React.useMemo(() => buildFacts(md.codes, md.data, pr.ctx), [md.codes, md.data, pr.ctx]);

  const resetView = () => { setFilter("all"); setSort("input"); setQuery(""); setLocalPage(1); setOpen(new Set()); };

  const sq = useSetQuery({
    onJob: (rows, m) => { md.applyJob(rows); setMeta(m); resetView(); },
    onFail: () => undefined,
    onResume: () => undefined,
  });

  const busyReason = md.loading ? "불러오는 중이에요. 끝난 뒤에 다시 눌러 주세요."
    : sq.busy ? "전체조회가 진행 중이에요. 끝난 뒤에 다시 눌러 주세요."
    : md.calcRunning ? "전체 계산 중이에요. 중지하거나 끝난 뒤에 눌러 주세요." : null;

  /** 입력칸의 번들코드를 불러온다 */
  const load = () => {
    if (busyReason) { toast(busyReason, "info"); return; }
    const r = parseCodes(text);
    if (!r.codes.length) { toast("번들코드를 입력해 주세요.", "error"); inputRef.current?.focus(); return; }
    const lock = lockFor(["cms", "sk"]);
    if (lock) { toast(lock, "error"); return; }
    const notes = [r.dup ? `중복 ${r.dup}개는 합쳤습니다.` : "", r.bad ? `번들코드 모양이 아닌 ${r.bad}개는 뺐습니다.` : ""].filter(Boolean).join(" ");
    if (notes) toast(notes, "info");
    setMeta(null); resetView();
    pr.setSavedCodes(r.codes);
    void md.loadCodes(r.codes);
  };
  const lookup = (sale?: typeof SALE_Y) => {
    if (busyReason) { toast(busyReason, "info"); return; }
    const reason = sq.reasonFor(sale);
    if (reason) { toast(reason, "error"); return; }
    void sq.run(sale);
  };
  const putText = (t: string) => { setText(t); inputRef.current?.focus(); };

  // 필터·검색·정렬이 걸리면 전체 목록에서 걸러 쪽을 나눈다. 아니면 불러온 순서 그대로(훅의 쪽)
  const active = filter !== "all" || query.trim() !== "" || sort !== "input";
  const all = React.useMemo(() => (active ? viewCodes(md.codes, md.data, pr.ctx, { filter, query, sort }) : md.codes), [active, md.codes, md.data, pr.ctx, filter, query, sort]);
  const pages = active ? Math.max(1, Math.ceil(all.length / PAGE_SIZE)) : md.pages;
  const page = active ? Math.min(localPage, pages) : md.page;
  const view = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const onPage = (n: number) => { if (active) setLocalPage(n); else md.setPage(n); };
  const patch = { filter: (f: FilterKey) => { setFilter(f); setLocalPage(1); }, sort: (s: SortKey) => { setSort(s); setLocalPage(1); }, query: (q: string) => { setQuery(q); setLocalPage(1); } };

  /** 행을 펼치거나 접는다. 펼칠 때 구성품·공급가·마진을 아직 안 불러왔으면 불러온다 */
  const toggle = (cd: string) => {
    const opening = !open.has(cd);
    setOpen((s) => { const n = new Set(s); if (opening) n.add(cd); else n.delete(cd); return n; });
    if (opening) void md.fill(cd);
  };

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
      const kind = await copyTable(t.head, t.rows.map((row) => row.map((v, i) => fmtCell(cols[i]?.id ?? "", v))));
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

  const chips = [
    { key: "all" as const, label: "전체", n: md.codes.length },
    { key: "loss" as const, label: "적자", n: facts.loss.length },
    { key: "missing" as const, label: "공급가 누락", n: facts.missing.length },
    ...(pr.showIdeal ? [{ key: "noIdeal" as const, label: "적정재고 0", n: facts.noIdeal.length }] : []),
    ...(facts.errors.length ? [{ key: "error" as const, label: "실패", n: facts.errors.length }] : []),
  ];

  const hasData = md.codes.length > 0;
  const startingLookup = !hasData && sq.busy;
  const done = facts.ok + facts.errors.length;

  return (
    <>
      <PageBar title="번들 마진계산기" back={{ href: "/", label: "홈으로" }}
        description={<>번들코드를 불러와 쿠폰적용가·공급가·마진을 한눈에 봅니다. 위쪽 숫자는 표에 계산된 값을 그대로 모아 보여 줍니다. 지난 28일 매출·판매량은 연동 전이라 비어 있습니다.</>} />
      <Page>
        <div className="space-y-3">
          <ControlBar text={text} onText={setText} inputRef={inputRef} loading={md.loading} lookupBusy={sq.busy} onLoad={load} onLookup={() => lookup()}
            progress={md.loading ? { label: "번들코드 불러오는 중", done, total: md.codes.length } : null} lookupProgress={sq.progress}
            tools={<><SettingsBar site={pr.site} onSite={pr.setSite} useBrand={pr.useBrand} onUseBrand={pr.setUseBrand} brandAll={pr.brandAll} onBrandAll={pr.setBrandAll} showIdeal={pr.showIdeal} onShowIdeal={pr.setShowIdeal} /><SetQueryOptions q={sq} /></>} />

          {!hasData && !startingLookup && (
            <EmptyDash disabled={!!busyReason} onExample={() => putText(EXAMPLE)} onLookup={() => lookup(SALE_Y)}
              savedN={pr.savedCodes.length} onSaved={pr.savedCodes.length ? () => putText(pr.savedCodes.join(" ")) : null} />
          )}

          {(hasData || startingLookup) && (
            <>
              {meta && (
                <p className="text-xs text-muted">
                  {meta.brand ? `[${meta.brand}] ` : ""}스타일코리안 수기관리 상품 <b className="font-semibold text-text-2 tabular-nums">{meta.skCount.toLocaleString()}</b>건 중 CMS 번들상품 <b className="font-semibold text-text-2 tabular-nums">{md.codes.length.toLocaleString()}</b>건을 찾았어요.
                  {meta.cmsCapped ? " CMS 조회 한도로 일부가 빠졌을 수 있어요." : ""}{" "}행을 누르면 구성품과 공급가·마진을 불러오고, [전체 계산]을 누르면 한꺼번에 채워요.
                </p>
              )}
              <KpiRow facts={facts} loading={md.loading || sq.busy || md.calcRunning} showIdeal={pr.showIdeal} filter={filter} onFilter={patch.filter} />
              <section aria-label="번들 마진 표" className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
                <ResultTools filter={filter} onFilter={patch.filter} chips={chips} query={query} onQuery={patch.query} sort={sort} onSort={patch.sort}
                  onCopy={() => void copyAll()} onDownload={() => void download()} exporting={exporting} onResetCols={() => pr.setColOrder([])} onCollapseAll={open.size ? () => setOpen(new Set()) : undefined}
                  calc={md.jobLoaded ? { running: md.calcRunning, onToggle: () => void md.calcAll() } : undefined} />
                {startingLookup ? <SkeletonBlock rows={6} label="전체조회 결과를 기다리는 중입니다" /> : table ? (
                  <MarginGrid className="max-h-[min(40rem,75dvh)] rounded-none border-0 shadow-none" view={view} total={all.length} data={md.data} page={page} pages={pages} onPage={onPage}
                    cols={cols} ctx={pr.ctx} siteLabel={String(pr.site)} useBrand={pr.useBrand} open={open} onToggle={toggle} onFill={(cd) => void md.fill(cd)}
                    onDeal={onDeal} onPromo={onPromo} onBrand={onBrand} onMoveCol={moveCol} />
                ) : (
                  <MarginCards className="rounded-none border-0 shadow-none" view={view} total={all.length} data={md.data} page={page} pages={pages} onPage={onPage} ctx={pr.ctx} open={open} onToggle={toggle} onFill={(cd) => void md.fill(cd)} />
                )}
              </section>
            </>
          )}
        </div>
      </Page>
    </>
  );
}
