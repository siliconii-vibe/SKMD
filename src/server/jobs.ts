import "server-only";
// 백그라운드 작업: 미리보기·등록은 몇 분 걸리므로 요청을 붙잡지 않고 서버 대기열(Aside)에서 돌린다.
// 사용자는 화면을 옮겨 다니며 쓰고, 끝나면 알림을 받는다. 결과는 디스크에 남겨 새로고침해도 사라지지 않는다.
// 실제 등록(submit)은 성공한 미리보기 + 확인창 [등록] 이 있을 때만 시작한다(canRegister).
// 예외: 사용자가 화면에서 [무컨펌]을 직접 켠 요청(noConfirm)은 미리보기·확인창 없이 시작한다(개발지침 §3 예외, 과장님 승인 필요). 나머지 점검(로그인·중복 SKU·구성품 누락 차단)은 그대로다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isFail, type Fail } from "./aside";
import { bundle } from "./bundle";
import { env } from "./env";
import { guardedRun } from "./guard";
import { canRegister, type GateResult } from "@/shared/rules/job-gate";
import { errorMessage } from "@/shared/errors";
import type { JobView } from "@/shared/types";

const g = globalThis as unknown as { __bmJobList?: { list: JobView[]; loaded: boolean } };
const S = (g.__bmJobList ??= { list: [], loaded: false });
const file = () => path.join(env.dataDir, "jobs.json");
const thumbDir = () => path.join(env.dataDir, "thumbs");
const thumbFile = (id: string) => path.join(thumbDir(), `${id.replace(/[^\w-]/g, "")}.webp`);

function load(): void {
  if (S.loaded) return;
  S.loaded = true;
  try {
    const raw = JSON.parse(fs.readFileSync(file(), "utf8")) as JobView[];
    if (Array.isArray(raw)) S.list = raw.map((j) => (j.state === "running" ? { ...j, state: "error" as const, endedAt: Date.now(), error: { code: "INTERRUPTED" as const, message: "서버가 다시 시작되어 작업이 중단되었습니다." } } : j));
  } catch { /* 처음 */ }
}
function save(): void {
  try { fs.mkdirSync(env.dataDir, { recursive: true }); fs.writeFileSync(file(), JSON.stringify(S.list), { mode: 0o600 }); } catch { /* 저장 실패 무시 */ }
}

export function listJobs(): JobView[] {
  load();
  return S.list;
}

export function readJobThumb(id: string): Buffer | null {
  try { return fs.readFileSync(thumbFile(id)); } catch { return null; }
}

export function dismissJob(id: string): void {
  load();
  S.list = S.list.filter((j) => j.id !== id || j.state === "running");
  save();
}

const won = (n: number | "") => (n === "" ? "" : "₩" + Number(n).toLocaleString("ko-KR"));

export type StartOpts = { cd: string; submit: boolean; previewId?: string | undefined; confirmed?: boolean | undefined; noConfirm?: boolean | undefined };
export type StartDeps = { run?: typeof bundle };

/** 번들 미리보기(submit=false) 또는 등록(submit=true)을 시작한다(요청은 바로 돌아간다). 등록은 canRegister 를 통과해야만 시작한다. */
export function startBundleJob(o: StartOpts, deps: StartDeps = {}): { job: JobView } | Fail | { gate: Exclude<GateResult, { ok: true }> } {
  load();
  if (S.list.some((j) => j.state === "running")) return { error: "BUSY" };
  if (o.submit && !o.noConfirm) {
    const gate = canRegister(S.list, { cd: o.cd, previewId: o.previewId, confirmed: o.confirmed === true, now: Date.now() });
    if (!gate.ok) return { gate };
  }
  const run = deps.run ?? bundle;
  const j: JobView = { id: crypto.randomBytes(6).toString("hex"), kind: "bundle", cd: o.cd, submit: o.submit, previewOf: o.submit && !o.noConfirm ? o.previewId : undefined, ...(o.submit && o.noConfirm ? { noConfirm: true } : {}), state: "running", phase: "대기열에서 기다리는 중", startedAt: Date.now(), endedAt: null, summary: null, error: null, result: null };
  S.list = [j, ...S.list].slice(0, 500); // 일괄 등록 결과(확인 열)를 새로고침 후에도 볼 수 있게 넉넉히 보관한다
  save();
  void guardedRun(["cms", "sk"], () => run(o.cd, o.submit, (p) => { j.phase = p; }))
    .then((r) => {
      j.endedAt = Date.now();
      if (isFail(r)) { j.state = "error"; j.error = { code: r.error, message: errorMessage(r.error, r.detail) }; }
      else {
        j.state = "done"; j.result = r.res;
        if (!o.submit) { try { fs.mkdirSync(thumbDir(), { recursive: true }); fs.writeFileSync(thumbFile(j.id), r.webp); j.hasThumb = true; } catch { /* 미리보기 이미지 저장 실패 */ } }
        const x = r.res;
        j.summary = o.submit ? `${x.sku} ${o.noConfirm ? "무컨펌 " : ""}등록 완료 (상품번호 ${x.id ?? "확인 필요"}) · ${x.name} · ${won(x.price)} · 재고 ${x.stock}` : `${x.name} · ${won(x.price)} · 재고 ${x.stock} — 스타일코리안 등록 화면(Aside 창)에 입력함, 저장·등록은 하지 않음. 화면에서 직접 확인하고 [등록]을 눌러 주세요`;
      }
      j.phase = j.state === "done" ? "완료" : "실패";
      save();
    }).catch(() => { j.state = "error"; j.endedAt = Date.now(); j.phase = "실패"; j.error = { code: "BROWSER", message: errorMessage("BROWSER") }; save(); });
  return { job: j };
}

/** 시험용: 상태 초기화 */
export function resetJobsForTest(): void { S.list = []; S.loaded = true; }
