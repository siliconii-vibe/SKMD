import type { Entry } from "./margin-types";
import type { FilterKey, SortKey } from "./margin-stats";
import type { LookupMeta } from "./set-query";

/** 답변 블록 종류: 세트코드 불러오기 · 이미 불러온 결과 다시 걸러 보기 · 전체조회 · 안내 */
type BlockKind = "fetch" | "view" | "lookup" | "hint";

/** 스레드의 질문 → 답변 한 쌍 */
export type Block = {
  id: number; question: string; kind: BlockKind;
  /** 이 답변이 보여 주는 목록 (전체조회가 끝나기 전에는 null) */
  runId: number | null;
  /** 이 답변의 표 보기 */
  filter: FilterKey; sort: SortKey; query: string; page: number;
  lookup?: { status: "running" | "done" | "error"; error?: string; meta?: LookupMeta };
  /** 안내 답변 문장 */
  hint?: string;
};

/** 목록 하나의 실행 당시 사본 (다음 질문이 시작되면 이전 목록은 이렇게 남는다) */
export type Snapshot = { codes: string[]; data: Record<string, Entry> };

/** 블록이 그릴 데이터: 가장 최근 목록이면 훅과 이어진 "살아 있는" 것, 아니면 사본 */
export type Resolved = {
  codes: string[]; data: Record<string, Entry>; live: boolean;
  page: number; pages: number; view: string[]; loading: boolean;
};
