"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV, TONE_TEXT } from "@/components/shell/nav";
import { ProgressBar } from "@/components/shell/progress-bar";
import { HeaderStatus } from "@/components/shell/header-status";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/button";
import { useMedia } from "@/hooks/use-media";

function Logo() {
  // 5.23 로고: 이미지 없이 글자 워드마크 — 회사명(브랜드 색) + 제품명(본문색), 같은 폰트
  return (
    <Link href="/" aria-label="SK MD 업무포털 홈" className="inline-flex items-baseline gap-1 text-2xl leading-none font-bold text-text no-underline select-none">
      <span className="text-brand">SK MD</span>
      <span>업무포털</span>
    </Link>
  );
}

function SideNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label="메뉴" className="flex flex-col gap-0.5">
      {NAV.map((n) => {
        if (n.group) { // 묶음 이름표: 클릭하지 않는 제목
          const G = n.icon;
          return (
            <div key={n.href} role="presentation" {...(collapsed ? { title: n.title } : {})} className={cn("mt-1 flex items-center gap-2.5 px-3 py-[7px] text-sm font-semibold text-text select-none", collapsed && "justify-center px-0")}>
              <span className={cn("inline-flex size-[26px] shrink-0 items-center justify-center", TONE_TEXT[n.tone])}><G size={22} aria-hidden /></span>
              {!collapsed && <span className="min-w-0 flex-1 truncate">{n.title}</span>}
            </div>
          );
        }
        const on = isActive(n.href) || (n.href === "/admin" && path.startsWith("/detail"));
        const Icon = n.icon;
        return (
          <Link key={n.href} href={n.href} {...(onNavigate ? { onClick: onNavigate } : {})} aria-current={on ? "page" : undefined} {...(collapsed ? { title: n.title } : {})}
            className={cn(
              "relative flex items-center gap-2.5 rounded-rail px-3 py-[7px] text-sm text-text-2 no-underline transition-colors duration-(--dur-fast) hover:bg-row-hover hover:text-text focus-visible:bg-row-hover focus-visible:shadow-[0_0_0_2px_var(--color-focus-ring)] focus-visible:outline-none",
              on && "bg-nav-active font-semibold text-nav-active-text hover:bg-nav-active",
              on && "before:absolute before:top-1/5 before:bottom-1/5 before:left-0 before:w-[3px] before:rounded-pill before:bg-nav-active-bar before:content-['']",
              n.child && !collapsed && "pl-8", // 번들메이커 아래 메뉴는 한 단계 들여 쓴다
              collapsed && "justify-center px-0",
            )}>
            <span className={cn("inline-flex size-[26px] shrink-0 items-center justify-center", TONE_TEXT[n.tone])}><Icon size={22} aria-hidden /></span>
            {!collapsed && <span className="min-w-0 flex-1 truncate">{n.title}</span>}
            {!collapsed && n.wip && <span className="text-2xs font-semibold text-warning">진행중</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const mobile = useMedia("(max-width: 767.98px)");
  const [drawer, setDrawer] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const path = usePathname();
  React.useEffect(() => { const t = setTimeout(() => setDrawer(false), 0); return () => clearTimeout(t); }, [path, mobile]);
  React.useEffect(() => {
    if (!drawer) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [drawer]);

  return (
    <div className="flex min-h-dvh flex-col">
      <ProgressBar />
      <header className="sticky top-0 z-(--z-topbar) flex h-(--topbar-h) items-center gap-4 border-b border-border bg-surface px-6 max-md:px-4">
        {mobile && <Button variant="ghost" size="icon" className="size-9" aria-label="메뉴 열기" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={18} aria-hidden /></Button>}
        <Logo />
        <div className="ml-auto flex items-center gap-4"><HeaderStatus /><ThemeToggle /></div>
      </header>
      <div className="flex min-h-0 flex-1">
        {!mobile && (
          <aside className={cn("sticky top-(--topbar-h) flex h-[calc(100dvh-var(--topbar-h))] shrink-0 flex-col border-r border-border bg-surface px-2 py-4 transition-[width] duration-(--dur-base) ease-out", collapsed ? "w-(--sidebar-w-collapsed)" : "w-(--sidebar-w)")}>
            <SideNav collapsed={collapsed} />
            <div className="flex-1" />
            <button type="button" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "메뉴 펼치기" : "메뉴 접기"} title={collapsed ? "메뉴 펼치기" : "메뉴 접기"}
              className="flex items-center gap-2.5 rounded-control px-3 py-[7px] text-sm text-muted transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-text">
              {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
              {!collapsed && <span>접기</span>}
            </button>
          </aside>
        )}
        <div className="flex min-w-0 max-w-(--content-max) flex-1 flex-col">
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
      {mobile && drawer && (
        <>
          <div className="fixed inset-0 z-(--z-drawer-overlay) bg-overlay" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="pop-in fixed inset-y-0 left-0 z-(--z-drawer) flex w-[min(280px,82vw)] flex-col bg-surface p-4 shadow-pop" aria-label="메뉴">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-md font-bold">메뉴</span>
              <Button variant="ghost" size="icon-sm" aria-label="메뉴 닫기" onClick={() => setDrawer(false)}><X size={16} aria-hidden /></Button>
            </div>
            <SideNav collapsed={false} onNavigate={() => setDrawer(false)} />
          </aside>
        </>
      )}
    </div>
  );
}
