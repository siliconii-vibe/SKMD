"use client";
import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

// 토글: 토큰 테마 · OS 기본 컨트롤 색 구성(color-scheme) · 저장값 셋을 함께 바꾼다. 현재 상태는 실제 적용된 테마에서 읽는다.
export function ThemeToggle() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const read = () => setDark(document.documentElement.getAttribute("data-theme") === "dark");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    const d = document.documentElement;
    d.setAttribute("data-theme", next);
    d.style.colorScheme = next;
    try { localStorage.setItem("app:theme", next); } catch { /* 저장 불가 */ }
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "라이트 테마로 바꾸기" : "다크 테마로 바꾸기"} title={dark ? "라이트 테마" : "다크 테마"} className="size-9 bg-icon-violet-soft text-icon-violet hover:-translate-y-px hover:bg-icon-violet-soft hover:text-icon-violet active:scale-[0.94]">
      {dark ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />}
    </Button>
  );
}
