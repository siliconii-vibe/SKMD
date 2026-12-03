"use client";
import Link from "next/link";
import { Badge, Card } from "@/components/ui/misc";
import { Page } from "@/components/shell/page-bar";
import { NAV, TONE_TEXT, type NavItem } from "@/components/shell/nav";
import { cn } from "@/lib/utils";

const SOFT = { teal: "bg-icon-teal-soft", blue: "bg-icon-blue-soft", violet: "bg-icon-violet-soft", green: "bg-icon-green-soft", amber: "bg-icon-amber-soft", rose: "bg-icon-rose-soft", sky: "bg-icon-sky-soft", slate: "bg-icon-slate-soft" } as const;
const DESC: Record<string, string> = {
  "/oneclick": "구성품 코드로 가상 번들 생성",
  "/cms": "CMS에서 번들 생성",
  "/admin": "CMS 번들상품을 어드민에 등록",
  "/margin": "쿠폰 적용 마진·공급가·재고 계산",
  "/board": "단일 상품이 들어간 어드민 번들 조회",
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
        <h1 className="mb-1 text-xl font-bold text-text">홈화면</h1>
        <p className="text-sm text-text-2">사용할 기능을 선택하세요.</p>
      </div>
      <div className="grid grid-cols-3 gap-4 max-md:grid-cols-1">
        {NAV.filter((n) => n.href !== "/" && !n.group).map((n) => <HomeCard key={n.href} n={n} />)}
      </div>
    </Page>
  );
}
