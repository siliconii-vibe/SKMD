import { Boxes, Calculator, Database, House, LayoutDashboard, PackageSearch, Zap, type LucideIcon } from "lucide-react";

// 사이드 메뉴 항목: 화면 키 · 아이콘(같은 글리프를 두 번 쓰지 않는다) · 이름(화면 제목과 같은 낱말) · 아이콘 톤
export const TONE_TEXT = { teal: "text-icon-teal", blue: "text-icon-blue", violet: "text-icon-violet", green: "text-icon-green", amber: "text-icon-amber", rose: "text-icon-rose", sky: "text-icon-sky", slate: "text-icon-slate" } as const;
export type NavItem = { href: string; title: string; icon: LucideIcon; tone: "teal" | "blue" | "violet" | "green" | "amber" | "rose" | "sky" | "slate"; wip?: boolean;
  /** 묶음 이름표: 링크가 아니라 아래 항목들을 묶는 제목이다(홈 카드에도 나오지 않는다) */
  group?: boolean;
  /** 묶음 이름표 아래 한 단계 들여 쓴다 */
  child?: boolean };

export const NAV: NavItem[] = [
  { href: "/", title: "홈화면", icon: House, tone: "slate" },
  { href: "#bundle", title: "번들메이커", icon: Boxes, tone: "slate", group: true },
  { href: "/oneclick", title: "원클릭 번들생성", icon: Zap, tone: "amber", child: true },
  { href: "/cms", title: "CMS 번들 생성", icon: Database, tone: "teal", child: true },
  { href: "/admin", title: "어드민 번들생성", icon: LayoutDashboard, tone: "blue", wip: true, child: true },
  { href: "/margin", title: "번들 마진계산기", icon: Calculator, tone: "violet", wip: true },
  { href: "/board", title: "번들 현황판", icon: PackageSearch, tone: "green", wip: true },
];
