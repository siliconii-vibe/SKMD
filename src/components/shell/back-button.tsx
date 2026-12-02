"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// 뒤로가기는 이 공용 컴포넌트 하나. 껍데기 없는 아이콘 버튼 32x32 · 왼쪽 꺾쇠 18px · hover 에서만 박스. (5.22)
// 목록으로 돌아가는 길은 페이지 바의 이 버튼 하나다 — 본문에 [목록으로] 버튼을 두지 않는다.
export function BackButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label} title={label}
      className="group inline-flex size-8 shrink-0 items-center justify-center rounded-control text-text-2 transition-colors duration-(--dur-fast) hover:bg-row-hover hover:text-text">
      <ChevronLeft size={18} aria-hidden className="transition-transform duration-(--dur-fast) ease-out group-hover:-translate-x-0.5" />
    </Link>
  );
}
