import "server-only";
// 번들 현황판 조회: 단일 상품코드 → CMS에서 그 상품이 들어간 번들 → 스타일코리안 어드민에서 각 번들 확인.
// 순서: ① 스타일코리안 어드민에서 입력한 상품 확인 → ② CMS에서 그 상품이 들어간 번들 목록 → ③ 스타일코리안 어드민에서 각 번들의 가격·재고·스위치 확인.
// 스타일코리안은 화면을 띄우지 않고 상품 목록 API 를 직접 불러 몇 초면 끝난다. 번들이 아주 많을 때를 위해 백그라운드 작업으로 돌리고 화면이 진행률을 폴링한다. 읽기 전용이며 작업은 하나씩.
import { isFail, type Fail } from "./aside";
import * as C from "./cms";
import * as K from "./sk";
import { isErrorCode, type ErrorCode } from "@/shared/errors";
import type { BoardJobState, BoardRow } from "@/shared/types";

type Job = {
  state: "running" | "done" | "error"; code: string; phase: string; done: number; total: number;
  sub: { name: string; gbn: string; inSk: boolean }; cmsSets: number; rows: BoardRow[]; missing: string[]; error: ErrorCode | null;
};
const jobs = ((globalThis as unknown as { __bmBoardJob?: Map<string, Job> }).__bmBoardJob ??= new Map<string, Job>());
const KEY = "operator";
const CHUNK = 30; // 한 번의 Aside 실행에서 확인할 번들 수 (실행 안에서 20개씩 동시에 부른다)

class JobFail extends Error {
  constructor(public readonly code: ErrorCode) { super(code); }
}
const must = <T,>(r: T | Fail): T => { if (isFail(r)) throw new JobFail(isErrorCode(r.error) ? r.error : "BROWSER"); return r; };

async function run(code: string): Promise<void> {
  const j: Job = { state: "running", code, phase: "스타일코리안 어드민에서 상품 확인 중", done: 0, total: 0, sub: { name: "", gbn: "", inSk: false }, cmsSets: 0, rows: [], missing: [], error: null };
  jobs.set(KEY, j);
  try {
    j.phase = "스타일코리안 어드민에서 상품 확인 중"; // ① 스타일코리안 먼저
    const me = must(await K.productsByCodes([code]));
    const mine = Object.values(me.rows)[0] ?? null;
    j.phase = "CMS에서 이 상품이 들어간 번들 찾는 중"; // ② CMS 역조회
    const s = must(await C.setsOf(code));
    j.sub = { name: mine?.name || s.subName, gbn: s.subGbn, inSk: !!mine }; j.cmsSets = s.sets.length; j.total = s.sets.length; j.phase = "스타일코리안 어드민에서 번들 확인 중"; // ③
    const found = new Map<string, BoardRow>();
    for (let i = 0; i < s.sets.length; i += CHUNK) {
      const chunk = s.sets.slice(i, i + CHUNK);
      const r = must(await K.productsByCodes(chunk.map((x) => x.set_cd)));
      for (const x of chunk) { const row = r.rows[x.set_cd]; if (row) found.set(x.set_cd, { ...row, qty: x.qty, cmps_cnt: x.cmps_cnt }); }
      j.done = Math.min(s.sets.length, i + CHUNK);
    }
    j.rows = s.sets.flatMap((x) => { const r = found.get(x.set_cd); return r ? [r] : []; });
    j.missing = s.sets.filter((x) => !found.has(x.set_cd)).map((x) => x.set_cd);
    j.state = "done"; j.phase = "완료";
  } catch (e) {
    j.state = "error"; j.phase = "실패";
    j.error = e instanceof JobFail ? e.code : "BROWSER";
  }
}

export function startBoardJob(code: string): { started: true } | Fail {
  const cur = jobs.get(KEY);
  if (cur && cur.state === "running") return { error: "BUSY" };
  void run(code);
  return { started: true };
}

export function getBoardJob(): BoardJobState {
  const j = jobs.get(KEY);
  if (!j) return { state: "none" };
  if (j.state === "running") return { state: "running", code: j.code, phase: j.phase, done: j.done, total: j.total };
  if (j.state === "error") return { state: "error", code: j.code, err: j.error ?? "BROWSER" };
  return { state: "done", code: j.code, sub: j.sub, cmsSets: j.cmsSets, rows: j.rows, missing: j.missing };
}
