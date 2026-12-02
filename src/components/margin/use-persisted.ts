"use client";
import * as React from "react";

// localStorage 를 useSyncExternalStore 로 읽는다: 서버·첫 렌더는 기본값, 마운트 뒤 저장값으로 바뀐다(SSR 안전).
// 저장이 막힌 환경(시크릿 창 등)에서는 메모리에만 두어 화면은 그대로 동작한다.
const listeners = new Set<() => void>();
const mem = new Map<string, string>();

function read(key: string): string | null {
  const m = mem.get(key);
  if (m !== undefined) return m;
  try { return localStorage.getItem(key); } catch { return null; }
}
function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const on = () => cb();
  window.addEventListener("storage", on);
  return () => { listeners.delete(cb); window.removeEventListener("storage", on); };
}

export function usePersisted<T>(key: string, fallback: T, guard: (v: unknown) => v is T): [T, (v: T) => void] {
  const raw = React.useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = React.useMemo<T>(() => {
    if (raw === null) return fallback;
    try { const v: unknown = JSON.parse(raw); return guard(v) ? v : fallback; } catch { return fallback; }
  }, [raw, fallback, guard]);
  const set = React.useCallback((v: T) => {
    const s = JSON.stringify(v);
    try { localStorage.setItem(key, s); mem.delete(key); } catch { mem.set(key, s); }
    listeners.forEach((l) => l());
  }, [key]);
  return [value, set];
}

// 값 검사(저장값이 깨졌으면 기본값으로)
export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isBool = (v: unknown): v is boolean => typeof v === "boolean";
export const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isNumMap = (v: unknown): v is Record<string, number> => isObj(v) && Object.values(v).every(isNum);
export const isBoolMap = (v: unknown): v is Record<string, boolean> => isObj(v) && Object.values(v).every(isBool);
export type QueryMode = "all" | "brand";
export const isMode = (v: unknown): v is QueryMode => v === "all" || v === "brand";
export type SaleSel = { Y: boolean; N: boolean };
export const isSale = (v: unknown): v is SaleSel => isObj(v) && isBool(v["Y"]) && isBool(v["N"]);
