"use client";
import * as React from "react";
import { ListTree } from "lucide-react";
import { Page, PageBar } from "@/components/shell/page-bar";
import { BundleRunnerProvider } from "@/components/bundle-runner";
import { CmpsModal } from "@/components/admin/cmps-modal";
import { Button } from "@/components/ui/button";
import { Card, CardHead, EmptyState, SkeletonBlock } from "@/components/ui/misc";
import { useToast } from "@/components/ui/toast";
import { useSession } from "@/components/session-provider";
import { getDetail } from "@/lib/api";
import type { DetailResponse } from "@/shared/types";

/** 상품 상세. 진입하면 상품구성 모달이 자동으로 열린다. */
export function DetailPage({ cd }: { cd: string }) {
  const { toast } = useToast();
  const { lockFor, status } = useSession();
  const [d, setD] = React.useState<DetailResponse | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [cmps, setCmps] = React.useState(true);
  const started = React.useRef(false);
  const lock = lockFor(["cms"]);

  React.useEffect(() => {
    if (started.current || !status) return;
    if (lock) return; // 로그인이 확인된 뒤에 읽는다
    started.current = true;
    getDetail(cd)
      .then((r) => { setD(r); toast("상세 정보를 불러왔습니다.", "success"); })
      .catch((e: unknown) => { setFailed(true); toast(e instanceof Error ? e.message : "상세 정보를 불러오지 못했습니다.", "error"); });
  }, [cd, status, lock, toast]);

  return (
    <BundleRunnerProvider lock={lockFor(["cms", "sk"])}>
      <PageBar title={`상품 상세 · ${cd}`} back={{ href: "/admin", label: "어드민 번들만들기로" }}
        description="CMS 상품 정보를 읽기 전용으로 보여 줍니다. [상품구성]에서 구성품을 보고 [번들등록]으로 시험 입력을 할 수 있습니다."
        actions={<Button variant="primary" onClick={() => setCmps(true)} lockedReason={lock}><ListTree size={15} aria-hidden />상품구성</Button>} />
      <Page>
        {lock && !d ? <Card><EmptyState tone="slate" title="로그인이 필요해요" desc={lock} /></Card>
          : failed ? <Card><EmptyState tone="rose" role="alert" title="상세 정보를 불러오지 못했어요" desc="잠시 뒤 다시 시도해 주세요." /></Card>
          : !d ? <Card><SkeletonBlock rows={8} label="상세 정보를 불러오는 중입니다" /></Card>
          : (
            <div className="space-y-4">
              {d.sections.map((s) => (
                <Card key={s.title}>
                  <CardHead title={s.title} />
                  <dl className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    {s.fields.map(([l, v]) => (
                      <div key={l} className="min-w-0 text-sm">
                        <dt className="text-xs font-semibold text-text-2">{l}</dt>
                        <dd className="mt-1 font-medium break-words text-text">{v || "-"}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              ))}
            </div>
          )}
        <CmpsModal cd={cd} open={cmps && !lock} onOpenChange={setCmps} />
      </Page>
    </BundleRunnerProvider>
  );
}
