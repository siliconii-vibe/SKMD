"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, PackagePlus, RefreshCw, Search } from "lucide-react";
import { Page, PageBar } from "@/components/shell/page-bar";
import { useBundleRunner, useJobs } from "@/components/jobs-provider";
import { Button } from "@/components/ui/button";
import { DataTable, type Col } from "@/components/ui/data-table";
import { Checkbox, Select } from "@/components/ui/inputs";
import { Badge, Card, EmptyState, SkeletonBlock } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useSession } from "@/components/session-provider";
import { getConfig, getProducts } from "@/lib/api";
import { exportProductList } from "@/components/admin/list-export";
import type { JobView, ProductRow, ProductsResponse } from "@/shared/types";

const PA_USERS = ["daeunk", "hannah", "hyoni", "hyoo", "jayee", "joo31", "reese", "samantha", "sherly", "soomin"]; // PA 전체 = 이 10명 (등록자 ID)
const LIST: Col<ProductRow>[] = [
  { key: "prod_gbn", label: "상품구분" }, { key: "prod_cd", label: "상품코드" }, { key: "rgst_user", label: "등록자" }, { key: "prod_nm", label: "상품명" },
  { key: "brand_nm", label: "브랜드" }, { key: "class1_nm", label: "기능구분 1" }, { key: "class2_nm", label: "기능구분 2" }, { key: "rgst_date", label: "생성일자" },
];

// 무컨펌 켜짐 = 확인 없이 실제 등록(개발지침 §3 예외), 꺼짐 = 어드민 등록 화면에 값만 채움(저장 안 함)
function BundleButton({ cd, noConfirm }: { cd: string; noConfirm: boolean }) {
  const { start, busyCd, busy } = useBundleRunner();
  const { runNow } = useJobs();
  const { lockFor } = useSession();
  return (
    <Button size="sm" variant={noConfirm ? "primary" : "secondary"} onClick={() => (noConfirm ? void runNow(cd, true) : start(cd))} loading={busyCd === cd} disabled={busy && busyCd !== cd}
      lockedReason={lockFor(["cms", "sk"])} title={noConfirm ? "무컨펌: 확인 없이 스타일코리안에 실제로 등록합니다." : "스타일코리안 등록 화면(Aside 창)에 번들 값을 채워 둡니다. 저장·등록은 하지 않으며, 화면에서 직접 확인하고 [등록]을 누르세요."}>
      <PackagePlus size={13} aria-hidden />{noConfirm ? "번들등록" : "어드민에 입력"}
    </Button>
  );
}

/** 상품별 최근 등록 결과(확인 열): 무컨펌·확인창 등록 모두. 작업 목록(.data/jobs.json)에서 읽어 새로고침 후에도 남는다. */
function ResultCell({ cd, jobs }: { cd: string; jobs: JobView[] }) {
  const j = jobs.find((x) => x.submit && x.cd.toLowerCase() === cd.toLowerCase()); // 목록은 최신이 앞
  if (!j) return null;
  if (j.state === "running") return <span className="text-muted">진행 중…</span>;
  if (j.state === "done") return <Badge tone="success">생성성공</Badge>;
  return <span className="inline-flex items-center gap-2"><Badge tone="danger">생성실패</Badge><span className="text-danger" title={j.error?.message}>{j.error?.message ?? ""}</span></span>;
}

function Inner() {
  const router = useRouter();
  const { toast } = useToast();
  const { lockFor } = useSession();
  const [who, setWho] = React.useState("");
  const [data, setData] = React.useState<ProductsResponse | null>(null);
  const [busy, setBusy] = React.useState<"load" | "more" | "page" | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const { jobs, runNow } = useJobs();
  const [noConfirm, setNoConfirm] = React.useState(false); // 새로고침하면 항상 꺼진 상태 (실수로 켜 둔 채 쓰지 않게)
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  const [bulk, setBulk] = React.useState<{ at: number; total: number } | null>(null);
  const [touched, setTouched] = React.useState(false);

  // 등록자 기본값 = 로그인한 CMS 사용자 아이디 (바꿀 수 있다). 이전에 고른 값이 있으면 그것을 우선한다.
  React.useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem("registrant"); } catch { /* 저장 불가 */ }
    try { const c = JSON.parse(sessionStorage.getItem("last") ?? "null") as ProductsResponse | null; if (c && Array.isArray(c.rows)) setTimeout(() => setData(c), 0); } catch { /* 없음 */ }
    if (saved !== null) { setTimeout(() => setWho(saved ?? ""), 0); return; }
    getConfig().then((c) => { if (c.registrant) setWho((cur) => cur || c.registrant); }).catch(() => undefined);
  }, []);

  const fetchPage = async (p: number, o: { refresh?: boolean; more?: boolean } = {}) => {
    if (busy) return;
    setBusy(o.refresh ? "load" : o.more ? "more" : "page");
    try {
      const d = await getProducts(who === "PA" ? PA_USERS.join(",") : who, p, o);
      setData(d); setTouched(true);
      try { sessionStorage.setItem("last", JSON.stringify(d)); } catch { /* 저장 불가 */ }
      if (o.refresh) toast(`CMS 번들상품 최근 ${d.scanned.toLocaleString()}건 중 ${d.total.toLocaleString()}개를 찾았습니다.`, "success");
      if (o.more) toast(`추가 조회 완료: 번들상품 ${d.scanned.toLocaleString()}건 중 ${d.total.toLocaleString()}개를 찾았습니다.` + (d.capped ? " 일부는 누락됐을 수 있습니다." : ""), d.capped ? "info" : "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "불러오지 못했습니다.", "error");
    } finally { setBusy(null); }
  };

  // 현재 조회 조건의 모든 페이지를 한 쪽씩 받아 현재 열 순서로 엑셀에 담는다
  const download = async () => {
    if (exporting || busy) return;
    setExporting(true);
    try {
      const reg = who === "PA" ? PA_USERS.join(",") : who;
      const first = await getProducts(reg, 1);
      const all = [...first.rows];
      for (let p = 2; p <= first.pages; p++) all.push(...(await getProducts(reg, p)).rows);
      if (!all.length) { toast("내려받을 행이 없습니다.", "info"); return; }
      await exportProductList(all, LIST, "list");
      toast(`${all.length.toLocaleString()}행을 엑셀로 내려받았습니다.`, "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "내려받지 못했습니다.", "error");
    } finally { setExporting(false); }
  };

  // 일괄 처리: 고른 상품을 한 건씩 차례로. 무컨펌 켜짐 = 확인 없이 실제 등록(개발지침 §3 예외), 꺼짐 = 어드민 화면에 입력만. 실패한 건은 선택을 유지해 다시 시도할 수 있다.
  const bulkRun = async () => {
    const codes = [...picked];
    if (!codes.length || bulk) return;
    const reg = noConfirm;
    let ok = 0, ng = 0;
    for (let i = 0; i < codes.length; i++) {
      const cd = codes[i] as string;
      setBulk({ at: i + 1, total: codes.length });
      const j = await runNow(cd, reg);
      if (j && j.state === "done") { ok++; setPicked((s) => { const n = new Set(s); n.delete(cd); return n; }); } else ng++;
    }
    setBulk(null);
    toast(`일괄 ${reg ? "등록" : "입력"} 마침: 성공 ${ok}건, 실패 ${ng}건`, ng === 0 ? "success" : "error");
  };

  const load = () => { try { sessionStorage.setItem("registrant", who); } catch { /* 저장 불가 */ } void fetchPage(1, { refresh: true }); };
  const lock = lockFor(["cms"]);
  const facts = data ? <span>총 <b className="font-bold text-text tabular-nums">{data.total.toLocaleString()}</b>개{data.capped ? (data.full ? " (일부 누락 가능)" : " (최근 1,000건 중)") : ""}</span> : null;

  return (
    <>
      <PageBar title="어드민 번들생성" back={{ href: "/", label: "홈으로" }} facts={facts}
        description={<><b>CMS 번들상품</b>을 읽어 스타일코리안 어드민에 번들을 등록합니다. 등록자를 고르고 [불러오기]를 누르면 번들상품이 30개씩 표시됩니다. [번들 미리보기]는 값을 만들어 보여 주기만 하고(저장 안 함), 미리보기 창의 [등록]과 확인창을 거쳐야 실제로 등록됩니다.</>} />
      <Page>
          <Card className="mb-4">
            <div className="flex flex-wrap items-center gap-3 p-3">
              <label className="flex items-center gap-2 text-sm text-text-2">등록자로 조회
                <Select sm aria-label="등록자" value={who} onChange={(e) => setWho(e.target.value)} className="w-48">
                  <option value="">전체</option><option value="PA">PA 전체</option>
                  {who && !PA_USERS.includes(who) && who !== "PA" && <option value={who}>{who}</option>}
                  {PA_USERS.map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </label>
              <Button size="sm" variant="primary" onClick={load} loading={busy === "load"} lockedReason={lock}><Search size={13} aria-hidden />불러오기</Button>
              <Checkbox label="무컨펌" checked={noConfirm} onChange={(e) => setNoConfirm(e.target.checked)} disabled={!!bulk} title="체크하면 [번들등록]·[일괄등록]이 확인 없이 스타일코리안에 실제로 등록합니다. 끄면 어드민 등록 화면에 값만 채웁니다." />
              {noConfirm && <span className="text-xs font-semibold text-danger">확인 없이 실제로 등록됩니다</span>}
              <Button size="sm" variant={noConfirm ? "primary" : "secondary"} disabled={picked.size === 0} loading={!!bulk} onClick={() => void bulkRun()} lockedReason={lock}
                title="체크한 상품을 한 건씩 차례로 처리합니다. 무컨펌을 켜면 확인 없이 등록까지 완료합니다.">
                <PackagePlus size={13} aria-hidden />{bulk ? `처리 중… (${bulk.at}/${bulk.total})` : `일괄등록 (${picked.size})`}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void download()} loading={exporting} lockedReason={lock} title="현재 조회 조건의 전체 목록(모든 페이지)을 지금 열 순서대로 엑셀로 내려받습니다"><Download size={13} aria-hidden />엑셀 다운로드</Button>
              {data?.canMore && (
                <Button size="sm" variant="secondary" onClick={() => void fetchPage(1, { more: true })} loading={busy === "more"} lockedReason={lock}
                  title="조회 결과가 10건 미만일 때, CMS를 기능구분별로 나눠 더 찾아봅니다 (1분 내외)"><RefreshCw size={13} aria-hidden />추가 불러오기</Button>
              )}
            </div>
          </Card>
          <Card>
            {busy === "load" && !data ? <SkeletonBlock rows={6} label="번들상품 목록을 불러오는 중입니다" />
              : !data ? <EmptyState tone="blue" title="아직 불러오지 않았어요" desc="[불러오기]를 누르면 번들상품이 30개씩 표시돼요." />
              : data.rows.length === 0 ? <EmptyState tone="slate" title="조건에 맞는 결과가 없어요" desc={touched ? "등록자를 바꾸거나 전체로 다시 불러와 보세요." : "조건을 바꿔 다시 불러와 보세요."} />
              : (
                <div className={busy ? "opacity-60 transition-opacity" : ""} aria-busy={!!busy}>
                  <DataTable cols={noConfirm ? [...LIST, { key: "result", label: "확인", render: (r: ProductRow) => <ResultCell cd={r.prod_cd} jobs={jobs} /> }] : LIST} rows={data.rows} rowKey={(r) => r.prod_cd} storageKey="list" minWidth={1100} action={(r) => <BundleButton cd={r.prod_cd} noConfirm={noConfirm} />}
                    select={{ checked: (r) => picked.has(r.prod_cd), disabled: !!bulk,
                      onToggle: (r, on) => setPicked((s) => { const n = new Set(s); if (on) n.add(r.prod_cd); else n.delete(r.prod_cd); return n; }),
                      onToggleAll: (rs, on) => setPicked((s) => { const n = new Set(s); rs.forEach((r) => { if (on) n.add(r.prod_cd); else n.delete(r.prod_cd); }); return n; }) }}
                    rowHref={(r) => "/detail/" + encodeURIComponent(r.prod_cd)} onRow={(r) => router.push("/detail/" + encodeURIComponent(r.prod_cd))} />
                  <Pagination page={data.page} pages={data.pages} total={data.total} size={data.size} disabled={!!busy} onPage={(p) => { void fetchPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                </div>
              )}
          </Card>
      </Page>
    </>
  );
}

export function AdminList() { return <Inner />; }
