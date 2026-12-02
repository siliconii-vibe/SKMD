import "server-only";
// 백그라운드 작업: 시험 입력·등록은 몇 분 걸리므로 요청을 붙잡지 않고 서버 대기열(Aside)에서 돌린다.
// 사용자는 화면을 옮겨 다니며 쓰고, 끝나면 알림을 받는다. 결과는 세션별로 디스크에 남겨 새로고침해도 사라지지 않는다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isFail, jobStore } from "./aside";
import { bundle } from "./bundle";
import { env } from "./env";
import type { Ctx } from "./guard";
import { inJob } from "./swap";
import { errorMessage } from "@/shared/errors";
import type { JobView } from "@/shared/types";

const g = globalThis as unknown as { __bmJobList?: Map<string, JobView[]>; __bmJobsLoaded?: boolean };
const store = (g.__bmJobList ??= new Map<string, JobView[]>());
const file = () => path.join(env.dataDir, "jobs.json");

function load(): void {
  if (g.__bmJobsLoaded) return;
  g.__bmJobsLoaded = true;
  try {
    const raw = JSON.parse(fs.readFileSync(file(), "utf8")) as Record<string, JobView[]>;
    for (const [k, list] of Object.entries(raw)) {
      store.set(k, list.map((j) => (j.state === "running" ? { ...j, state: "error" as const, endedAt: Date.now(), error: { code: "INTERRUPTED" as const, message: "서버가 다시 시작되어 작업이 중단되었습니다." } } : j)));
    }
  } catch { /* 처음 */ }
}
function save(): void {
  try { fs.mkdirSync(env.dataDir, { recursive: true }); fs.writeFileSync(file(), JSON.stringify(Object.fromEntries(store)), { mode: 0o600 }); } catch { /* 저장 실패 무시 */ }
}

export function listJobs(key: string): JobView[] {
  load();
  return store.get(key) ?? [];
}

export function dismissJob(key: string, id: string): void {
  load();
  store.set(key, (store.get(key) ?? []).filter((j) => j.id !== id || j.state === "running"));
  save();
}

const won = (n: number | "") => (n === "" ? "" : "₩" + Number(n).toLocaleString("ko-KR"));

/** 번들 시험 입력/등록 작업을 시작한다(요청은 바로 돌아간다). 실제 등록(submit)은 화면의 확인창을 거친 요청에서만 true 로 온다. */
export function startBundleJob(ctx: Ctx, cd: string, submit: boolean): JobView {
  load();
  const j: JobView = { id: crypto.randomBytes(6).toString("hex"), kind: "bundle", cd, submit, state: "running", phase: "대기열에서 기다리는 중", startedAt: Date.now(), endedAt: null, summary: null, error: null, result: null };
  store.set(ctx.key, [j, ...(store.get(ctx.key) ?? [])].slice(0, 30));
  save();
  // 요청 처리 작업 범위에서 떼어 내 별도 작업으로 대기열에 넣는다(끝에서 이 사용자의 세션을 Aside 에서 지운다)
  jobStore.exit(() => {
    void inJob(ctx.slot, ["cms", "sk"], async () => {
      j.phase = "구성 확인 (CMS 상품구성)";
      return bundle(ctx, cd, submit, (p) => { j.phase = p; });
    }).then((r) => {
      j.endedAt = Date.now();
      if (isFail(r)) { j.state = "error"; j.error = { code: r.error, message: errorMessage(r.error, r.detail) }; }
      else { j.state = "done"; j.result = r; j.summary = submit ? `${r.sku} 등록 완료 (상품번호 ${r.id ?? "확인 필요"}) · ${r.name} · ${won(r.price)} · 재고 ${r.stock}` : `${r.name} · ${won(r.price)} · 재고 ${r.stock} (시험 입력, 등록 안 함)`; }
      j.phase = j.state === "done" ? "완료" : "실패";
      save();
    }).catch(() => { j.state = "error"; j.endedAt = Date.now(); j.phase = "실패"; j.error = { code: "BROWSER", message: errorMessage("BROWSER") }; save(); });
  });
  return j;
}
