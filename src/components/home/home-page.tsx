"use client";
import Link from "next/link";
import { LoginChecklist } from "@/components/login-checklist";
import { Badge, Card } from "@/components/ui/misc";
import { Page } from "@/components/shell/page-bar";
import { NAV, TONE_TEXT, type NavItem } from "@/components/shell/nav";
import { cn } from "@/lib/utils";

const SOFT = { teal: "bg-icon-teal-soft", blue: "bg-icon-blue-soft", violet: "bg-icon-violet-soft", green: "bg-icon-green-soft", amber: "bg-icon-amber-soft", rose: "bg-icon-rose-soft", sky: "bg-icon-sky-soft", slate: "bg-icon-slate-soft" } as const;
const DESC: Record<string, string> = {
  "/oneclick": "구성품 상품코드를 입력해 가상 번들(virtual bundle)을 만듭니다.",
  "/cms": "CMS에서 번들을 만드는 화면입니다.",
  "/admin": "CMS 세트상품을 읽어 스타일코리안 어드민에 번들을 등록합니다.",
  "/margin": "쿠폰 적용 마진, 공급가, 구성품별 재고를 계산해 비교합니다.",
};

function HomeCard({ n }: { n: NavItem }) {
  const Icon = n.icon;
  return (
    <Link href={n.href} className="group block rounded-card no-underline focus-visible:outline-offset-4">
      <Card className="h-full p-6 text-center transition-[box-shadow,transform,border-color] duration-(--dur-base) ease-out group-hover:-translate-y-0.5 group-hover:border-card-open-border group-hover:shadow-pop">
        <div aria-hidden className={cn("mx-auto mb-5 flex size-20 items-center justify-center rounded-card", SOFT[n.tone], TONE_TEXT[n.tone])}><Icon size={36} /></div>
        <div className="mb-2 flex flex-wrap items-center justify-center gap-x-2">
          <h2 className="text-md font-semibold text-text">{n.title}</h2>
          {n.wip && <Badge tone="warning">진행중</Badge>}
        </div>
        <p className="text-sm leading-[1.55] text-text-2">{DESC[n.href]}</p>
      </Card>
    </Link>
  );
}

export function HomePage() {
  return (
    <Page className="space-y-6">
      <div>
        <h1 className="mb-1 text-xl font-bold text-text">번들메이커</h1>
        <p className="text-sm text-text-2">사용할 기능을 선택하세요.</p>
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
        {NAV.filter((n) => n.href !== "/").map((n) => <HomeCard key={n.href} n={n} />)}
      </div>
      <LoginChecklist />
    </Page>
  );
}
