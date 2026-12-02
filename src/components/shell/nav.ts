import { Calculator, Database, House, LayoutDashboard, Zap, type LucideIcon } from "lucide-react";

// 사이드 메뉴 항목: 화면 키 · 아이콘(같은 글리프를 두 번 쓰지 않는다) · 이름(화면 제목과 같은 낱말) · 아이콘 톤
export const TONE_TEXT = { teal: "text-icon-teal", blue: "text-icon-blue", violet: "text-icon-violet", green: "text-icon-green", amber: "text-icon-amber", rose: "text-icon-rose", sky: "text-icon-sky", slate: "text-icon-slate" } as const;
export type NavItem = { href: string; title: string; icon: LucideIcon; tone: "teal" | "blue" | "violet" | "green" | "amber" | "rose" | "sky" | "slate"; wip?: boolean };

export const NAV: NavItem[] = [
  { href: "/", title: "번들메이커", icon: House, tone: "slate" },
  { href: "/oneclick", title: "원클릭 번들만들기", icon: Zap, tone: "amber" },
  { href: "/cms", title: "CMS 번들만들기", icon: Database, tone: "teal" },
  { href: "/admin", title: "어드민 번들만들기", icon: LayoutDashboard, tone: "blue", wip: true },
  { href: "/margin", title: "번들 마진계산기", icon: Calculator, tone: "violet", wip: true },
];
