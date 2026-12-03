"use client";
import * as React from "react";
import { getCosts, getMargin, getMarginMany } from "@/lib/api";
import { errorMessage } from "@/shared/errors";
import type { CostsRow, SetJobRow } from "@/shared/types";
import { useToast } from "@/components/ui/toast";
import { okEntry, PAGE_SIZE, rowFromMargin, type Entry } from "./margin-types";

/** 한 번에 묶어 요청하는 번들코드 수 */
const BATCH = 10;
const msgOf = (e: unknown) => (e instanceof Error ? e.message : "알 수 없는 오류가 났습니다.");

/** 표에 올라간 번들코드·행 데이터와 불러오기·채우기 동작 (원본의 codes / data / open / pg) */
export function useMarginData() {
  const { toast } = useToast();
  const [codes, setCodes] = React.useState<string[]>([]);
  const [data, setData] = React.useState<Record<string, Entry>>({});
  const [open, setOpen] = React.useState<ReadonlySet<string>>(() => new Set<string>());
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [calcRunning, setCalcRunning] = React.useState(false);
  const [jobLoaded, setJobLoaded] = React.useState(false);
  const dataRef = React.useRef(data);
  const codesRef = React.useRef(codes);
  const costing = React.useRef(false);
  const stopCalc = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const commit = React.useCallback((next: Record<string, Entry>) => { dataRef.current = next; setData(next); }, []);
  const put = React.useCallback((cd: string, e: Entry) => commit({ ...dataRef.current, [cd]: e }), [commit]);

  /** 전체조회로 들어온 행(이름·가격만 있음)의 공급가·마진·구성품·적정재고를 불러온다. 실패 문구를 돌려준다(성공이면 null). */
  const fill = React.useCallback(async (cd: string): Promise<string | null> => {
    const e = dataRef.current[cd];
    if (e?.status !== "ok" || !e.row.partial || e.row.filling) return null;
    put(cd, okEntry({ ...e.row, filling: true, calcError: undefined }));
    try {
      put(cd, okEntry(rowFromMargin(await getMargin(cd))));
      return null;
    } catch (err) {
      const message = msgOf(err);
      put(cd, okEntry({ ...e.row, filling: false, calcError: message }));
      return message;
    }
  }, [put]);

  const fillWithToast = React.useCallback(async (cd: string) => {
    const err = await fill(cd);
    if (err) toast(err, "error");
  }, [fill, toast]);

  const toggle = React.useCallback((cd: string) => {
    const next = new Set(open);
    if (next.has(cd)) next.delete(cd); else { next.add(cd); void fillWithToast(cd); }
    setOpen(next);
  }, [open, fillWithToast]);

  const expandAll = React.useCallback(() => {
    setOpen(new Set(codesRef.current.filter((c) => dataRef.current[c]?.status === "ok")));
  }, []);
  const collapseAll = React.useCallback(() => setOpen(new Set<string>()), []);

  const pages = Math.max(1, Math.ceil(codes.length / PAGE_SIZE));
  const curPage = Math.min(Math.max(1, page), pages);

  // 전체조회로 들어온 행은 화면에 보이는 행부터 공급가·마진을 자동으로 채운다 (한 번에 최대 30건)
  React.useEffect(() => {
    if (costing.current) return;
    const todo = codes.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE).filter((c) => {
      const e = data[c];
      return e?.status === "ok" && e.row.partial && e.row.cost == null && !e.row.costTried && !e.row.filling;
    });
    if (!todo.length) return;
    costing.current = true;
    const marked = { ...dataRef.current };
    todo.forEach((c) => { const e = marked[c]; if (e?.status === "ok") marked[c] = okEntry({ ...e.row, costTried: true, costing: true }); });
    commit(marked);
    void (async () => {
      let res: Record<string, CostsRow> = {};
      let failure: string | null = null;
      try { res = (await getCosts(todo)).rows; } catch (err) { failure = msgOf(err); }
      costing.current = false;
      if (!alive.current) return;
      const next = { ...dataRef.current }; // 기다리는 동안 다른 행이 바뀌었을 수 있어 지금 값에서 시작한다
      todo.forEach((c) => {
        const e = next[c];
        if (e?.status !== "ok") return;
        const x = res[c], d = e.row;
        next[c] = okEntry(failure ? { ...d, costing: false, calcError: failure }
          : x && !x.none ? { ...d, costing: false, cost: x.cost, costMissing: x.costMissing, comps: x.comps }
          : { ...d, costing: false, calcError: x?.none ? "구성품이 없습니다" : "공급가를 읽지 못했습니다" });
      });
      commit(next);
      if (failure) toast(failure, "error");
    })();
  }, [codes, data, curPage, commit, toast]);

  /** 입력한 번들코드를 하나씩 불러온다 (진행에 따라 행이 채워진다) */
  const loadCodes = React.useCallback(async (list: string[]) => {
    if (loading) return;
    codesRef.current = list; setCodes(list); setPage(1); setOpen(new Set<string>()); setJobLoaded(false); setLoading(true);
    const init: Record<string, Entry> = {};
    list.forEach((c) => { init[c] = { status: "loading" }; });
    commit(init);
    let errors = 0;
    // 여러 건을 묶어 한 번에 요청한다 (서버가 단계별로 탭 하나씩만 연다). 묶음이 끝날 때마다 행이 채워진다.
    for (let i = 0; i < list.length; i += BATCH) {
      if (!alive.current) return;
      const part = list.slice(i, i + BATCH);
      try {
        const r = await getMarginMany(part);
        const next = { ...dataRef.current };
        for (const cd of part) {
          const x = r.rows[cd];
          if (x && !("error" in x)) next[cd] = okEntry(rowFromMargin(x));
          else { errors++; next[cd] = { status: "error", message: errorMessage(x?.error, x?.detail) }; }
        }
        commit(next);
      } catch (err) {
        const next = { ...dataRef.current };
        part.forEach((cd) => { errors++; next[cd] = { status: "error", message: msgOf(err) }; });
        commit(next);
      }
    }
    if (!alive.current) return;
    setLoading(false);
    if (!list.length) toast("번들코드를 입력해 주세요.", "error");
    else if (errors) toast(`${list.length}건 중 ${errors}건을 불러오지 못했습니다. 표의 해당 행에서 이유를 확인하세요.`, "error");
    else toast(`${list.length}건 조회를 마쳤습니다.`, "success");
  }, [loading, commit, toast]);

  /** 번들코드 전체조회 결과를 표에 채운다 (partial 행) */
  const applyJob = React.useCallback((rows: SetJobRow[]) => {
    const list = rows.map((r) => r.sku);
    const next: Record<string, Entry> = {};
    rows.forEach((r) => { next[r.sku] = okEntry({ sku: r.sku, name: r.name, price: r.price, msrp: r.msrp, stock: r.stock, partial: true }); });
    codesRef.current = list; setCodes(list); commit(next); setPage(1); setOpen(new Set<string>()); setJobLoaded(true);
  }, [commit]);

  /** 전체 계산(순차). 돌아가는 중에 다시 부르면 중지 */
  const calcAll = React.useCallback(async () => {
    if (calcRunning) { stopCalc.current = true; return; }
    setCalcRunning(true); stopCalc.current = false;
    let done = 0, errors = 0;
    for (const cd of codesRef.current) {
      if (stopCalc.current || !alive.current) break;
      const e = dataRef.current[cd];
      if (e?.status === "ok" && e.row.partial && !e.row.filling) { if (await fill(cd)) errors++; else done++; }
    }
    if (!alive.current) return;
    const stopped = stopCalc.current;
    setCalcRunning(false);
    const tail = errors ? ` (${errors}건은 계산하지 못했습니다. 표의 해당 행에서 이유를 확인하세요)` : "";
    toast(`${stopped ? "계산을 중지했습니다" : "전체 계산을 마쳤습니다"}: ${done}건 계산${tail}.`, errors ? "error" : "success");
  }, [calcRunning, fill, toast]);

  return { codes, data, open, page: curPage, pages, setPage, loading, calcRunning, jobLoaded, toggle, expandAll, collapseAll, fill: fillWithToast, loadCodes, applyJob, calcAll };
}
