"use client";
import { clampPct } from "@/shared/rules/margin";
import { isBool, isBoolMap, isNum, isNumMap, isStrArr, usePersisted } from "./use-persisted";
import type { CalcCtx } from "./margin-calc";
import * as React from "react";

const EMPTY_STR: string[] = [];
const EMPTY_NUM: Record<string, number> = {};
const EMPTY_BOOL: Record<string, boolean> = {};

/** 화면 설정 (원본과 같은 localStorage 키) */
export function useMarginPrefs() {
  const [site, setSite] = usePersisted("mg:site", 25, isNum);
  const [useBrand, setUseBrand] = usePersisted("mg:useBrand", false, isBool);
  const [brandAll, setBrandAll] = usePersisted("mg:brandAll", 0, isNum);
  const [showIdeal, setShowIdeal] = usePersisted("mg:ideal", false, isBool);
  const [deal, setDeal] = usePersisted("mg:deal", EMPTY_BOOL, isBoolMap);
  const [brand, setBrand] = usePersisted("mg:brand", EMPTY_NUM, isNumMap);
  const [promo, setPromo] = usePersisted("mg:promo", EMPTY_NUM, isNumMap);
  const [colOrder, setColOrder] = usePersisted("mg:cols", EMPTY_STR, isStrArr);
  const [savedCodes, setSavedCodes] = usePersisted("mg:codes", EMPTY_STR, isStrArr);
  const ctx = React.useMemo<CalcCtx>(() => ({ site: clampPct(site), useBrand, brandAll, brand, deal, promo }), [site, useBrand, brandAll, brand, deal, promo]);
  return { site, setSite, useBrand, setUseBrand, brandAll, setBrandAll, showIdeal, setShowIdeal, deal, setDeal, brand, setBrand, promo, setPromo, colOrder, setColOrder, savedCodes, setSavedCodes, ctx };
}
