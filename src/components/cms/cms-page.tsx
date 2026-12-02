import { Page, PageBar } from "@/components/shell/page-bar";
import { Card, EmptyState } from "@/components/ui/misc";

export function CmsPage() {
  return (
    <>
      <PageBar title="CMS 번들만들기" back={{ href: "/", label: "홈으로" }} description="CMS에서 번들을 만드는 화면입니다." />
      <Page><Card><EmptyState tone="amber" title="아직 준비 중이에요" desc="CMS 번들만들기는 아직 만들고 있어요. 어드민 번들만들기를 먼저 이용해 주세요." /></Card></Page>
    </>
  );
}
