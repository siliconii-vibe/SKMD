"use client";
import * as React from "react";
import { subscribePending } from "@/lib/api";

// 5.19 상단 진행바 — 화면 맨 위 3px, 진행 중인 데이터 요청 수가 1 이상이면 시작, 0 이면 끝. 화면마다 배선하지 않는다(전역 하나).
export function ProgressBar() {
  const [n, setN] = React.useState(0);
  React.useEffect(() => subscribePending(setN), []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-(--z-portal) h-[3px] overflow-hidden">
      {n > 0 && <div className="topbar-progress h-full w-full" />}
    </div>
  );
}
