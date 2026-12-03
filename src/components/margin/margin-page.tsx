"use client";
import * as React from "react";
import { History, SearchCheck, TrendingDown, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { useMedia } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { AnswerBlock, type BlockHandlers } from "./answer-block";
import { Composer } from "./composer";
import { buildColumns } from "./margin-calc";
import { MarginDetail } from "./margin-detail";
import { viewCodes } from "./margin-stats";
import { okEntry, PAGE_SIZE, type Entry } from "./margin-types";
import type { Intent } from "./prompt-parse";
import { SetQueryOptions, useSetQuery } from "./set-query";
import { SettingsBar } from "./settings-bar";
import { copyTable, downloadXlsx, fmtCell, fullTable } from "./table-export";
import { Mark, Question, Suggest } from "./thread-parts";
import type { Block, Resolved, Snapshot } from "./thread-types";
import { useMarginData } from "./use-margin-data";
import { useMarginPrefs } from "./use-margin-prefs";

/** 상세가 화면 높이를 넘지 않게: 넘으면 안에서 스크롤한다 */
const MAX_H = "max-h-[calc(100dvh-var(--topbar-h)-var(--pagebar-h)-var(--space-8))]";
/** 시작 화면·스레드가 화면 높이를 채우게 (입력창을 아래에 붙이기 위해) */
const FILL_H = "min-h-[calc(100dvh-var(--topbar-h)-var(--pagebar-h)-var(--space-10))]";
/** 예시 세트코드 */
const EXAMPLE = ["VTCM21-anniv2", "VTS24-bw2"];
const SALE_Y = { Y: true, N: false } as const;

/** 번들 마진계산기 (/margin): 프롬프트 → 이해한 내용 → 질문·답변 스레드 (요약 · 인사이트 · 결과 표 · 후속 제안). 규칙 기반이며 LLM 은 쓰지 않는다 */
export function MarginPage() {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const pr = useMarginPrefs();
  const md = useMarginData();
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const [blocks, setBlocks] = React.useState<Block[]>([]);
  const [snaps, setSnaps] = React.useState<Record<number, Snapshot>>({});
  const [liveRun, setLiveRun] = React.useState(0); // 훅과 이어진 가장 최근 목록
  const [sel, setSel] = React.useState<{ blockId: number; sku: string } | null>(null);
  const [exporting, setExporting] = React.useState<number | null>(null);
  const [fill, setFill] = React.useState<{ text: string; n: number } | null>(null);
  const ids = React.useRef({ block: 0, run: 0 });
  const wide = useMedia("(min-width: 1024px)"); // 상세를 옆에 붙일 수 있는 폭
  const table = useMedia("(min-width: 768px)"); // 그 아래는 카드 목록

  const cols = React.useMemo(() => buildColumns({ site: pr.site, useBrand: pr.useBrand, showIdeal: pr.showIdeal, colOrder: pr.colOrder }), [pr.site, pr.useBrand, pr.showIdeal, pr.colOrder]);

  const mk = (kind: Block["kind"], question: string, over: Partial<Block>): Block => ({ id: ++ids.current.block, kind, question, runId: null, filter: "all", sort: "input", query: "", page: 1, ...over });
  const push = (b: Block) => setBlocks((p) => [...p, b]);

  /** 지금 목록을 사본으로 남긴다 (다음 목록이 훅을 차지하기 전에). 계산 중이던 표시는 걷어 낸다 */
  const freeze = () => {
    if (!liveRun || !md.codes.length) return;
    const data: Record<string, Entry> = {};
    for (const [k, e] of Object.entries(md.data)) data[k] = e.status === "ok" && (e.row.filling || e.row.costing) ? okEntry({ ...e.row, filling: false, costing: false }) : e;
    setSnaps((s) => ({ ...s, [liveRun]: { codes: md.codes, data } }));
  };

  const sq = useSetQuery({
    onJob: (rows, meta) => {
      freeze();
      const runId = ++ids.current.run;
      md.applyJob(rows);
      setLiveRun(runId); setSel(null);
      setBlocks((p) => {
        const at = p.findLastIndex((b) => b.lookup?.status === "running");
        const done = { runId, lookup: { status: "done" as const, meta } };
        if (at < 0) return [...p, mk("lookup", "세트코드 전체조회", done)];
        return p.map((b, i) => (i === at ? { ...b, ...done } : b));
      });
    },
    onFail: (m) => setBlocks((p) => p.map((b) => (b.lookup?.status === "running" ? { ...b, lookup: { status: "error", error: m } } : b))),
    onResume: () => setBlocks((p) => (p.some((b) => b.lookup?.status === "running") ? p : [...p, mk("lookup", "진행 중인 세트코드 전체조회", { lookup: { status: "running" } })])),
  });

  const busyReason = md.loading ? "불러오는 중이에요. 끝난 뒤에 이어서 물어보세요."
    : sq.busy ? "전체조회가 진행 중이에요. 끝난 뒤에 이어서 물어보세요."
    : md.calcRunning ? "전체 계산 중이에요. 중지하거나 끝난 뒤에 물어보세요." : null;

  /** 세트코드를 새로 불러온다 */
  const startRun = (codes: string[], question: string, over: Partial<Block> = {}, save = true): boolean => {
    const lock = lockFor(["cms", "sk"]);
    if (lock) { toast(lock, "error"); return false; }
    freeze();
    const runId = ++ids.current.run;
    setLiveRun(runId); setSel(null);
    if (save) pr.setSavedCodes(codes);
    void md.loadCodes(codes);
    push(mk("fetch", question, { runId, ...over }));
    return true;
  };
  const startLookup = (question: string, sale: Intent["sale"]): boolean => {
    const reason = sq.reasonFor(sale);
    if (reason) { toast(reason, "error"); return false; }
    push(mk("lookup", question, { lookup: { status: "running" } }));
    void sq.run(sale);
    return true;
  };

  const lastRun = (): number | null => blocks.findLast((b) => b.runId !== null)?.runId ?? null;

  /** 문장을 보낸다. 보내지 못하면 false (이유는 토스트) */
  const submit = (i: Intent, text: string): boolean => {
    if (busyReason) { toast(busyReason, "info"); return false; }
    const q = text.trim();
    if (i.dup || i.tooLong) toast([i.dup ? `중복 ${i.dup}개는 합쳤습니다.` : "", i.tooLong ? `너무 긴 코드 ${i.tooLong}개는 뺐습니다.` : ""].filter(Boolean).join(" "), "info");
    const over = { filter: i.filter, sort: i.sort, query: i.query };
    if (i.lookup) return startLookup(q, i.sale);
    if (i.codes.length) return startRun(i.codes, q, over);
    if (i.filter !== "all" || i.sort !== "input" || i.query) {
      const run = lastRun();
      if (run !== null) { push(mk("view", q, { runId: run, ...over })); return true; }
      if (pr.savedCodes.length) return startRun(pr.savedCodes, q, over);
    }
    push(mk("hint", q, { hint: "어떤 세트코드를 볼지 알려 주세요. 세트코드를 붙여넣거나, 아래 제안으로 시작해 보세요." }));
    return true;
  };

  const suggest = (key: "example" | "lookup" | "loss" | "saved") => {
    if (busyReason) { toast(busyReason, "info"); return; }
    if (key === "example") startRun(EXAMPLE, "예시 세트코드로 마진 보기");
    else if (key === "lookup") startLookup("판매중 세트코드 전체 조회", SALE_Y);
    else if (key === "saved") startRun(pr.savedCodes, `지난번 세트코드 ${pr.savedCodes.length}개 다시 보기`);
    else if (pr.savedCodes.length) startRun(pr.savedCodes, "적자 번들만 찾기", { filter: "loss" });
    else { setFill({ text: "적자만 ", n: (fill?.n ?? 0) + 1 }); inputRef.current?.focus(); toast("찾아볼 세트코드를 붙여넣어 주세요.", "info"); }
  };

  const resolve = (b: Block): Resolved | null => {
    if (b.runId === null) return null;
    const live = b.runId === liveRun;
    const snap = live ? undefined : snaps[b.runId];
    const codes = live ? md.codes : snap?.codes;
    const data = live ? md.data : snap?.data;
    if (!codes || !data) return null;
    const pages = live ? md.pages : Math.max(1, Math.ceil(codes.length / PAGE_SIZE));
    const page = live ? md.page : Math.min(Math.max(1, b.page), pages);
    const view = viewCodes(codes.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), data, pr.ctx, { filter: b.filter, query: b.query, sort: b.sort });
    return { codes, data, live, page, pages, view, loading: live && md.loading };
  };

  const select = (b: Block, cd: string | null) => {
    if (!cd) { setSel(null); return; }
    setSel({ blockId: b.id, sku: cd });
    if (b.runId === liveRun) void md.fill(cd);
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

  const copyAll = async (b: Block) => {
    const r = resolve(b);
    if (!r || !r.codes.length) { toast("복사할 행이 없습니다.", "error"); return; }
    const t = fullTable(cols, r.codes, r.data, pr.ctx);
    try {
      const kind = await copyTable(t.head, t.rows.map((row) => row.map((v, i) => fmtCell(cols[i]?.id ?? "", v))));
      toast(kind === "rich" ? `표 ${t.rows.length}행을 복사했습니다. 엑셀에 붙여넣으세요.` : `표 ${t.rows.length}행을 복사했습니다 (텍스트).`, "success");
    } catch (e) { toast("복사하지 못했습니다: " + (e instanceof Error ? e.message : "알 수 없는 오류"), "error"); }
  };
  const download = async (b: Block) => {
    const r = resolve(b);
    if (!r || !r.codes.length) { toast("내려받을 행이 없습니다.", "error"); return; }
    const t = fullTable(cols, r.codes, r.data, pr.ctx);
    setExporting(b.id);
    try { await downloadXlsx(cols, t.head, t.rows); toast(`${t.rows.length}행을 내려받았습니다.`, "success"); }
    catch (e) { toast("내려받지 못했습니다: " + (e instanceof Error ? e.message : "알 수 없는 오류"), "error"); }
    finally { setExporting(null); }
  };

  const handlers: BlockHandlers = {
    onDeal, onPromo, onBrand, onMoveCol: moveCol, onResetCols: () => pr.setColOrder([]),
    onPatch: (id, p) => setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...p, page: 1 } : b))),
    onAskView: (b, label, v) => { if (busyReason) { toast(busyReason, "info"); return; } if (b.runId !== null) push(mk("view", label, { runId: b.runId, ...v })); },
    onRetry: (b, codes) => { if (busyReason) { toast(busyReason, "info"); return; } void b; startRun(codes, `실패한 코드 ${codes.length}개 다시 시도`, {}, false); },
    onPage: (b, n) => { if (b.runId === liveRun) md.setPage(n); else setBlocks((bs) => bs.map((x) => (x.id === b.id ? { ...x, page: n } : x))); },
    onSelect: select,
    onCopy: (b) => void copyAll(b), onDownload: (b) => void download(b),
    onCalcAll: () => void md.calcAll(),
    onSuggest: (k) => suggest(k),
  };

  // 새 질문이 쌓이면 그 질문이 위에 오도록 스크롤한다
  const count = blocks.length;
  React.useEffect(() => {
    const last = blocks[blocks.length - 1];
    if (last) document.getElementById(`q-${last.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 질문이 늘 때만
  }, [count]);

  const selBlock = sel ? blocks.find((b) => b.id === sel.blockId) : undefined;
  const selR = selBlock ? resolve(selBlock) : null;
  const selView = selR?.view ?? [];
  const at = sel ? selView.indexOf(sel.sku) : -1;
  const prevCd = at > 0 ? selView[at - 1] : undefined;
  const nextCd = at >= 0 ? selView[at + 1] : undefined;
  const goto = (cd: string | undefined) => { if (cd && selBlock) select(selBlock, cd); };

  const empty = blocks.length === 0;
  const composer = (
    <Composer hero={empty} inputRef={inputRef} busy={md.loading || sq.busy} onSubmit={submit} fill={fill}
      tools={
        <>
          <SettingsBar site={pr.site} onSite={pr.setSite} useBrand={pr.useBrand} onUseBrand={pr.setUseBrand} brandAll={pr.brandAll} onBrandAll={pr.setBrandAll} showIdeal={pr.showIdeal} onShowIdeal={pr.setShowIdeal} />
          <SetQueryOptions q={sq} />
        </>
      } />
  );

  return (
    <>
      <PageBar title="번들 마진계산기" back={{ href: "/", label: "홈으로" }}
        description={<>세트코드를 붙여넣거나 문장으로 물어보세요. 쿠폰적용가·공급가·마진을 계산해 요약해 드립니다. 이 화면은 정해진 규칙으로 문장을 읽으며 AI 모델을 호출하지 않습니다. 지난 28일 매출·판매량은 연동 전이라 비어 있습니다.</>}
        actions={!empty ? <Button size="sm" variant="ghost" disabled={!!busyReason} onClick={() => { setBlocks([]); setSnaps({}); setSel(null); setLiveRun(0); }}>새 대화</Button> : undefined} />
      <Page>
        <div className="flex items-start gap-4">
          <div className={cn("flex min-w-0 flex-1 flex-col", FILL_H)}>
            {empty ? (
              <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 pb-16 max-md:justify-start max-md:pt-8">
                <div className="rise-in space-y-3 text-center">
                  <Mark className="mx-auto size-10" size={20} />
                  <h2 className="text-2xl leading-tight font-bold text-text">안녕하세요. 어떤 번들의 마진을 볼까요?</h2>
                  <p className="text-md leading-relaxed text-muted">세트코드를 붙여넣거나 문장으로 물어보세요.<br className="max-md:hidden" /> 적자 번들, 단가가 빠진 구성품도 찾아 드려요.</p>
                </div>
                <div className="rise-in" style={{ animationDelay: "var(--dur-stagger)" }}>{composer}</div>
                <div className="rise-in flex flex-wrap justify-center gap-2" style={{ animationDelay: "calc(var(--dur-stagger) * 2)" }}>
                  <Suggest big icon={<WandSparkles size={15} />} onClick={() => suggest("example")}>예시 세트코드로 마진 보기</Suggest>
                  <Suggest big icon={<SearchCheck size={15} />} onClick={() => suggest("lookup")}>판매중 세트코드 전체 조회</Suggest>
                  <Suggest big icon={<TrendingDown size={15} />} onClick={() => suggest("loss")}>적자 번들만 찾기</Suggest>
                  {pr.savedCodes.length > 0 && <Suggest big icon={<History size={15} />} onClick={() => suggest("saved")}>지난번 세트코드 {pr.savedCodes.length}개 다시 보기</Suggest>}
                </div>
              </div>
            ) : (
              <>
                <div className="mx-auto w-full max-w-4xl flex-1 space-y-8 pt-2 pb-8">
                  {blocks.map((b) => {
                    const r = resolve(b);
                    return (
                      <div key={b.id} className="space-y-4">
                        <Question id={b.id}>{b.question}</Question>
                        <AnswerBlock block={b} r={r} h={handlers} cols={cols} ctx={pr.ctx} showIdeal={pr.showIdeal} useBrand={pr.useBrand} wide={table}
                          selected={sel?.blockId === b.id ? sel.sku : null} exporting={exporting === b.id} busy={!!busyReason}
                          lookup={{ progress: sq.progress, calcRunning: md.calcRunning }} />
                      </div>
                    );
                  })}
                </div>
                <div className="sticky bottom-0 z-(--z-sticky) mx-auto w-full max-w-4xl bg-linear-to-t from-bg from-75% to-transparent pt-6 pb-2">{composer}</div>
              </>
            )}
          </div>
          {sel && selBlock && wide && (
            <MarginDetail className={MAX_H} code={sel.sku} entry={selR?.data[sel.sku]} mobile={false} ctx={pr.ctx} onDeal={onDeal} onPromo={onPromo} onBrand={onBrand}
              onFill={(cd) => { if (selR?.live) void md.fill(cd); }} onClose={() => setSel(null)} onPrev={prevCd ? () => goto(prevCd) : null} onNext={nextCd ? () => goto(nextCd) : null} />
          )}
        </div>
        {sel && selBlock && !wide && (
          <MarginDetail code={sel.sku} entry={selR?.data[sel.sku]} mobile ctx={pr.ctx} onDeal={onDeal} onPromo={onPromo} onBrand={onBrand}
            onFill={(cd) => { if (selR?.live) void md.fill(cd); }} onClose={() => setSel(null)} onPrev={prevCd ? () => goto(prevCd) : null} onNext={nextCd ? () => goto(nextCd) : null} />
        )}
      </Page>
    </>
  );
}
