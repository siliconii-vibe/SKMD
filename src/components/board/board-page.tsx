"use client";
import * as React from "react";
import Link from "next/link";
import { Download, RefreshCw, Search } from "lucide-react";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useSession } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { DataTable, type Col } from "@/components/ui/data-table";
import { Input, Segmented, Select } from "@/components/ui/inputs";
import { Card, EmptyState, SkeletonBlock } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { ApiError, getBoardJob, startBoardJob } from "@/lib/api";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/shared/errors";
import type { BoardJobState, BoardRow } from "@/shared/types";

// 번들 현황판: 단일 상품코드를 검색하면 그 상품이 구성품으로 들어간 어드민(스타일코리안) 번들상품을 보여 준다. 읽기 전용.
// 화면은 어드민 '상품관리'와 비슷하게 만든다(검색창 · 상태 필터 · 목록 · 엑셀). 스위치는 값만 보여 준다.
type Done = Extract<BoardJobState, { state: "done" }>;
type YN = "" | "Y" | "N";
type FilterKey = "sale" | "soldout" | "show";
const FILTERS: { key: FilterKey; label: string }[] = [{ key: "sale", label: "판매중" }, { key: "soldout", label: "품절" }, { key: "show", label: "노출" }];
const YN_OPTIONS: { value: YN; label: string }[] = [{ value: "", label: "전체" }, { value: "Y", label: "Y" }, { value: "N", label: "N" }];
const won = (n: number | null) => (n == null ? "-" : "₩" + n.toLocaleString("ko-KR"));

function ReadSwitch({ on, label }: { on: boolean; label: string }) {
  return (
    <span role="img" aria-label={`${label} ${on ? "켜짐" : "꺼짐"}`} title={`${label}: ${on ? "켜짐" : "꺼짐"}`}
      className={cn("inline-flex h-5 w-9 items-center rounded-pill px-0.5", on ? "justify-end bg-accent" : "justify-start bg-border-strong")}>
      <span className="size-4 rounded-pill bg-surface shadow-card" />
    </span>
  );
}

// 열 순서: 상품코드 · 상품명 · MSRP · 판매가격 · 카테고리 · 가용/전체 · 홀드 · 판매 · 노출 · 수기 · 품절 (스위치·홀드는 좁게, 상품명은 넓게)
const COLS: Col<BoardRow>[] = [
  { key: "sku", label: "상품코드", render: (r) => <Link href={"/detail/" + encodeURIComponent(r.sku)} className="font-mono text-xs font-semibold text-accent underline underline-offset-2">{r.sku}</Link> },
  { key: "name", label: "상품명", render: (r) => <span title={r.name}>{r.name}</span> },
  { key: "msrp", label: "MSRP", render: (r) => <span className="tabular-nums text-text-2">{won(r.msrp)}</span> },
  { key: "price", label: "판매가격", render: (r) => <span className="font-semibold tabular-nums">{won(r.price)}</span> },
  { key: "cat", label: "카테고리", render: (r) => <div><div>{r.cat1 || "-"}</div><div className="text-xs text-muted">{r.cat2}</div></div> },
  { key: "stock", label: "가용/전체", render: (r) => <span className="tabular-nums"><b className="font-semibold">{r.avail ?? "-"}</b><span className="text-muted"> / {r.total ?? "-"}</span></span> },
  { key: "hold", label: "홀드", narrow: true, render: (r) => <span className={cn("tabular-nums", r.hold ? "text-danger" : "text-muted")}>{r.hold ?? "-"}</span> },
  { key: "sale", label: "판매", narrow: true, render: (r) => <ReadSwitch on={r.sale} label="판매" /> },
  { key: "show", label: "노출", narrow: true, render: (r) => <ReadSwitch on={r.show} label="노출" /> },
  { key: "manual", label: "수기", narrow: true, render: (r) => <ReadSwitch on={r.manual} label="수기관리" /> },
  { key: "soldout", label: "품절", narrow: true, render: (r) => <ReadSwitch on={r.soldout} label="품절" /> },
];
// 열 너비 기본값(%): 상품명을 가장 넓게, 홀드·스위치는 좁게. 열 수(11)와 같아야 한다.
const COL_WIDTHS = [11, 28, 8, 8, 13, 8, 4, 5, 5, 5, 5];

async function exportXlsx(rows: BoardRow[], code: string): Promise<void> {
  const XLSX = await import("xlsx");
  const yn = (v: boolean) => (v ? "Y" : "N");
  const head = ["상품코드", "상품명", "상품번호", "분류", "판매가", "시중가", "할인율(%)", "가용", "전체", "홀드", "판매", "노출", "수기관리", "품절", "이 상품 수량", "구성품 종류 수"];
  const body = rows.map((r) => [r.sku, r.name, r.itId, [r.cat1, r.cat2].filter(Boolean).join(" / "), r.price, r.msrp, r.pct, r.avail, r.total, r.hold, yn(r.sale), yn(r.show), yn(r.manual), yn(r.soldout), r.qty, r.cmps_cnt]);
  const ws = XLSX.utils.aoa_to_sheet([head, ...body.map((r) => r.map((v) => v ?? ""))]);
  ws["!cols"] = head.map((_, i) => ({ wch: i === 1 ? 52 : i === 3 ? 28 : 13 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "포함 번들");
  const d = new Date(), p2 = (n: number) => String(n).padStart(2, "0");
  XLSX.writeFile(wb, `번들현황판_${code}_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}.xlsx`);
}

function Inner() {
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [code, setCode] = React.useState("");
  const [data, setData] = React.useState<Done | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [prog, setProg] = React.useState("");
  const [flt, setFlt] = React.useState<Record<FilterKey, YN>>({ sale: "", soldout: "", show: "" });
  const [size, setSize] = React.useState(30);
  const [pg, setPg] = React.useState(1);
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // 진행 중이거나 끝난 조회를 서버에서 읽어 온다. silent = 화면을 다시 열어 이전 결과를 복원할 때(완료 알림 없음)
  const poll = React.useCallback(async (silent: boolean) => {
    setBusy(true);
    try {
      for (;;) {
        const j = await getBoardJob();
        if (!alive.current) return;
        if (j.state === "running") {
          setProg(`${j.phase}${j.total ? ` (${j.done}/${j.total})` : ""} … 번들이 많으면 시간이 걸릴 수 있습니다.`);
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        setProg("");
        if (j.state === "done") { setData(j); setCode(j.code); setPg(1); if (!silent) toast(`${j.code}: 어드민 번들상품 ${j.rows.length}건을 찾았습니다.`, "success"); }
        else if (j.state === "error" && !silent) toast(errorMessage(j.err), "error");
        break;
      }
    } catch (e) {
      setProg("");
      if (!silent) toast(e instanceof Error ? e.message : "조회하지 못했습니다.", "error");
    } finally { if (alive.current) setBusy(false); }
  }, [toast]);
  React.useEffect(() => { const t = setTimeout(() => { void poll(true); }, 0); return () => clearTimeout(t); }, [poll]);

  const run = async (c: string) => {
    const v = c.trim();
    if (!v || busy) return;
    setProg("조회를 시작합니다…");
    try { await startBoardJob(v); } catch (e) {
      if (!(e instanceof ApiError && e.code === "BUSY")) { setProg(""); toast(e instanceof Error ? e.message : "조회를 시작하지 못했습니다.", "error"); return; }
    }
    void poll(false);
  };

  const lock = lockFor(["cms", "sk"]);
  const rows = (data?.rows ?? []).filter((r) => FILTERS.every(({ key }) => !flt[key] || (flt[key] === "Y") === r[key]));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(pg, pages);
  const facts = data ? <span>{data.code} · 어드민 번들 <b className="font-bold text-text tabular-nums">{data.rows.length}</b>건</span> : null;

  return (
    <>
      <PageBar title="번들 현황판" back={{ href: "/", label: "홈으로" }} facts={facts} />
      <Page>
        <Card className="mb-4">
          <form className="flex flex-wrap items-center gap-3 p-3" onSubmit={(e) => { e.preventDefault(); void run(code); }}>
            <Input aria-label="단일 상품코드" placeholder="단일 상품코드를 입력하세요 (예: HAHC02-OCR)" value={code} onChange={(e) => setCode(e.target.value)} onClear={() => setCode("")} autoComplete="off" className="min-w-64" />
            <Button type="submit" size="md" variant="primary" loading={busy} lockedReason={lock} disabled={!code.trim()}><Search size={14} aria-hidden />검색</Button>
          </form>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border p-3 text-sm text-text-2">
            <span className="text-muted">상태</span>
            {FILTERS.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-2">
                <span>{label}</span>
                <Segmented sm label={`${label} 필터`} value={flt[key]} options={YN_OPTIONS} onChange={(v) => { setFlt((f) => ({ ...f, [key]: v })); setPg(1); }} />
              </div>
            ))}
          </div>
        </Card>
        {prog && <p role="status" className="mb-3 text-sm text-text-2">{prog}</p>}
        <Card>
          {!data && busy ? <SkeletonBlock rows={6} label="번들상품을 찾는 중입니다" />
            : !data ? <EmptyState tone="blue" title="아직 검색하지 않았어요" desc="상품코드를 입력하고 [검색]을 누르면 그 상품이 들어간 어드민 번들상품이 나와요." />
            : (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
                  <h2 className="text-base font-semibold text-text">상품 목록 ({rows.length}건)</h2>
                  <div className="ml-auto flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void run(data.code)} disabled={busy} lockedReason={lock} title="같은 상품코드로 다시 조회"><RefreshCw size={13} aria-hidden />새로고침</Button>
                    <Select sm aria-label="한 쪽에 보여 줄 개수" value={size} onChange={(e) => { setSize(Number(e.target.value)); setPg(1); }}>
                      {[30, 50, 100].map((n) => <option key={n} value={n}>{n}개씩 보기</option>)}
                    </Select>
                    <Button size="sm" variant="secondary" disabled={!rows.length} onClick={() => void exportXlsx(rows, data.code).then(() => toast(`${rows.length}행을 엑셀로 내려받았습니다.`, "success"))}><Download size={13} aria-hidden />엑셀 다운로드</Button>
                  </div>
                </div>
                <p className="border-b border-border px-4 py-2 text-sm text-text-2" title={data.missing.length ? "어드민에 없는 번들: " + data.missing.join(", ") : undefined}>
                  {data.sub.name ? `상품: ${data.sub.name} · ` : ""}{data.sub.gbn === "ST" ? "※ 입력한 코드는 단일상품이 아니라 번들상품입니다. · " : ""}{data.sub.inSk ? "" : "※ 스타일코리안 어드민에 이 상품이 없습니다. · "}
                  CMS에서 이 상품이 들어간 번들 {data.cmsSets}건 중 어드민에 있는 번들 {data.rows.length}건{data.missing.length ? ` (어드민에 없는 ${data.missing.length}건 제외)` : ""}
                </p>
                {rows.length === 0
                  ? <EmptyState small tone="slate" title={data.rows.length ? "필터 조건에 맞는 번들상품이 없어요" : data.cmsSets ? "이 상품이 들어간 번들이 어드민에 없어요" : "이 상품이 들어간 번들상품이 없어요"} {...(data.rows.length ? {} : { desc: "상품코드를 확인해 보세요." })} />
                  : (
                    <div className={busy ? "opacity-60 transition-opacity" : ""} aria-busy={busy}>
                      <DataTable cols={COLS} rows={rows.slice((page - 1) * size, page * size)} rowKey={(r) => r.sku} storageKey="board3" minWidth={1000} defaultWidths={COL_WIDTHS} />
                      <Pagination page={page} pages={pages} total={rows.length} size={size} disabled={busy} onPage={setPg} />
                    </div>
                  )}
              </>
            )}
        </Card>
      </Page>
    </>
  );
}

export function BoardPage() { return <Inner />; }
