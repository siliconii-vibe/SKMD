"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, RefreshCw, Search } from "lucide-react";
import { Page, PageBar } from "@/components/shell/page-bar";
import { BundleRunnerProvider, useBundleRunner } from "@/components/bundle-runner";
import { Button } from "@/components/ui/button";
import { DataTable, type Col } from "@/components/ui/data-table";
import { Select } from "@/components/ui/inputs";
import { Card, EmptyState, SkeletonBlock } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useSession } from "@/components/session-provider";
import { getConfig, getProducts } from "@/lib/api";
import type { ProductRow, ProductsResponse } from "@/shared/types";

const PA_USERS = ["daeunk", "hannah", "hyoni", "hyoo", "jayee", "joo31", "reese", "samantha", "sherly", "soomin"]; // PA 전체 = 이 10명 (등록자 ID)
const LIST: Col<ProductRow>[] = [
  { key: "prod_gbn", label: "상품구분" }, { key: "prod_cd", label: "상품코드" }, { key: "rgst_user", label: "등록자" }, { key: "prod_nm", label: "상품명" },
  { key: "brand_nm", label: "브랜드" }, { key: "class1_nm", label: "기능구분 1" }, { key: "class2_nm", label: "기능구분 2" }, { key: "use_yn", label: "사용여부" },
];

function BundleButton({ cd }: { cd: string }) {
  const { start, busyCd, busy } = useBundleRunner();
  const { lockFor } = useSession();
  return (
    <Button size="sm" variant="secondary" onClick={() => start(cd)} loading={busyCd === cd} disabled={busy && busyCd !== cd}
      lockedReason={lockFor(["cms", "sk"])} title="스타일코리안 등록 화면에 값만 채웁니다(시험 입력). 확인창에서 [등록]을 눌러야 실제로 등록됩니다.">
      <PackagePlus size={13} aria-hidden />번들등록
    </Button>
  );
}

function Inner() {
  const router = useRouter();
  const { toast } = useToast();
  const { lockFor, status } = useSession();
  const [who, setWho] = React.useState("");
  const [data, setData] = React.useState<ProductsResponse | null>(null);
  const [busy, setBusy] = React.useState<"load" | "more" | "page" | null>(null);
  const [touched, setTouched] = React.useState(false);

  // 등록자 기본값 = 로그인한 CMS 사용자 아이디 (바꿀 수 있다). 이전에 고른 값이 있으면 그것을 우선한다.
  React.useEffect(() => {
    let saved: string | null = null;
    try { saved = sessionStorage.getItem("registrant"); } catch { /* 저장 불가 */ }
    try { const c = JSON.parse(sessionStorage.getItem("last") ?? "null") as ProductsResponse | null; if (c && Array.isArray(c.rows)) setTimeout(() => setData(c), 0); } catch { /* 없음 */ }
    if (saved !== null) { setTimeout(() => setWho(saved ?? ""), 0); return; }
    getConfig().then((c) => { if (c.registrant) setWho((cur) => cur || c.registrant); }).catch(() => undefined);
  }, [status?.cmsUser]);

  const fetchPage = async (p: number, o: { refresh?: boolean; more?: boolean } = {}) => {
    if (busy) return;
    setBusy(o.refresh ? "load" : o.more ? "more" : "page");
    try {
      const d = await getProducts(who === "PA" ? PA_USERS.join(",") : who, p, o);
      setData(d); setTouched(true);
      try { sessionStorage.setItem("last", JSON.stringify(d)); } catch { /* 저장 불가 */ }
      if (o.refresh) toast(`CMS 세트상품 최근 ${d.scanned.toLocaleString()}건 중 ${d.total.toLocaleString()}개를 찾았습니다.`, "success");
      if (o.more) toast(`추가 조회 완료: 세트상품 ${d.scanned.toLocaleString()}건 중 ${d.total.toLocaleString()}개를 찾았습니다.` + (d.capped ? " 일부는 누락됐을 수 있습니다." : ""), d.capped ? "info" : "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "불러오지 못했습니다.", "error");
    } finally { setBusy(null); }
  };

  const load = () => { try { sessionStorage.setItem("registrant", who); } catch { /* 저장 불가 */ } void fetchPage(1, { refresh: true }); };
  const lock = lockFor(["cms"]);
  const facts = data ? <span>총 <b className="font-bold text-text tabular-nums">{data.total.toLocaleString()}</b>개{data.capped ? (data.full ? " (일부 누락 가능)" : " (최근 1,000건 중)") : ""}</span> : null;

  return (
    <>
      <PageBar title="어드민 번들만들기" back={{ href: "/", label: "홈으로" }} facts={facts}
        description={<><b>CMS 세트상품</b>을 읽어 스타일코리안 어드민에 번들을 등록합니다. 등록자를 고르고 [불러오기]를 누르면 세트상품이 30개씩 표시됩니다. [번들등록]은 먼저 <b>시험 입력</b>(저장 안 함)을 하고, 확인창에서 [등록]을 눌러야 실제로 등록됩니다.</>} />
      <Page>
        <BundleRunnerProvider lock={lockFor(["cms", "sk"])}>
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
              {data?.canMore && (
                <Button size="sm" variant="secondary" onClick={() => void fetchPage(1, { more: true })} loading={busy === "more"} lockedReason={lock}
                  title="조회 결과가 10건 미만일 때, CMS를 기능구분별로 나눠 더 찾아봅니다 (1분 내외)"><RefreshCw size={13} aria-hidden />추가 불러오기</Button>
              )}
            </div>
          </Card>
          <Card>
            {busy === "load" && !data ? <SkeletonBlock rows={6} label="세트상품 목록을 불러오는 중입니다" />
              : !data ? <EmptyState tone="blue" title="아직 불러오지 않았어요" desc="[불러오기]를 누르면 세트상품이 30개씩 표시돼요." />
              : data.rows.length === 0 ? <EmptyState tone="slate" title="조건에 맞는 결과가 없어요" desc={touched ? "등록자를 바꾸거나 전체로 다시 불러와 보세요." : "조건을 바꿔 다시 불러와 보세요."} />
              : (
                <div className={busy ? "opacity-60 transition-opacity" : ""} aria-busy={!!busy}>
                  <DataTable cols={LIST} rows={data.rows} rowKey={(r) => r.prod_cd} storageKey="list" minWidth={1100} action={(r) => <BundleButton cd={r.prod_cd} />}
                    rowHref={(r) => "/detail/" + encodeURIComponent(r.prod_cd)} onRow={(r) => router.push("/detail/" + encodeURIComponent(r.prod_cd))} />
                  <Pagination page={data.page} pages={data.pages} total={data.total} size={data.size} disabled={!!busy} onPage={(p) => { void fetchPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                </div>
              )}
          </Card>
        </BundleRunnerProvider>
      </Page>
    </>
  );
}

export function AdminList() { return <Inner />; }
