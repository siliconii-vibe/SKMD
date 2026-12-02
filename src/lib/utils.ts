import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** 천 단위 구분. 모르는 값(null·undefined·NaN)은 빈 문자열 — 0 으로 채우지 않는다. */
export function fmtInt(n: number | null | undefined): string {
  return n == null || !Number.isFinite(n) ? "" : Math.round(n).toLocaleString("ko-KR");
}
