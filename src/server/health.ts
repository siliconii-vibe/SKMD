import "server-only";
// Aside 상태 감시 (spec 4-2): 서버 시작 시 + 1분마다.
// Aside 앱 실행 여부 · Aside 계정(CLI) 로그인 여부 · 작업에 쓰는 프로필 연결 여부.
// 꺼져 있으면 자동으로 다시 실행 1회 시도 → 실패하면 ASIDE_DOWN. 계정 로그아웃이면 ASIDE_LOGIN_REQUIRED(자동으로 못 한다).
import { execFile } from "node:child_process";
import { env } from "./env";
import type { ErrorCode } from "@/shared/errors";
import { asideSpace } from "./slots";

export type Health = { ok: boolean; code?: ErrorCode; detail?: string; checkedAt: number; account?: string };

type Runner = (cmd: string, args: string[], timeoutMs: number) => Promise<{ code: number; out: string }>;

const defaultRun: Runner = (cmd, args, timeoutMs) =>
  new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr);
      if (!err) return resolve({ code: 0, out });
      const code = typeof (err as { code?: unknown }).code === "number" ? ((err as { code: number }).code) : -1;
      resolve({ code, out: out || err.message });
    });
  });

const g = globalThis as unknown as { __bmHealth?: { h: Health; timer?: NodeJS.Timeout; lastNotify: number; checking?: Promise<Health> | undefined } };
const S = (g.__bmHealth ??= { h: { ok: false, code: "ASIDE_DOWN", detail: "아직 확인하지 않았습니다", checkedAt: 0 }, lastNotify: 0 });

export function getHealth(): Health {
  return S.h;
}

function relaunch(run: Runner): Promise<unknown> {
  if (process.platform === "darwin") return run("open", ["-a", env.asideApp], 10_000);
  if (process.platform === "win32" && process.env.ASIDE_EXE) return run(process.env.ASIDE_EXE, [], 10_000);
  return Promise.resolve();
}

/** 명령 실행 함수를 바꿔 끼울 수 있다 (시험용). */
export async function checkAside(run: Runner = defaultRun, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<Health> {
  const now = Date.now();
  const status = async () => run(env.asideBin, ["account", "status"], 15_000);
  let st = await status();
  if (st.code !== 0 && !/signed (in|out)|not signed/i.test(st.out)) {
    // Aside 가 꺼져 있는 것으로 보고 한 번 다시 실행해 본다
    await relaunch(run);
    await wait(8000);
    st = await status();
    if (st.code !== 0 && !/signed (in|out)|not signed/i.test(st.out)) return { ok: false, code: "ASIDE_DOWN", detail: "Aside 를 실행하지 못했습니다", checkedAt: now };
  }
  if (!/signed in/i.test(st.out) || /not signed in|signed out/i.test(st.out)) return { ok: false, code: "ASIDE_LOGIN_REQUIRED", checkedAt: now };
  const account = (/\S+@\S+/.exec(st.out) ?? [])[0];
  // 작업에 쓰는 프로필이 연결돼 있는지
  const pr = await run(env.asideBin, ["host", "profiles"], 15_000);
  if (pr.code !== 0) return { ok: false, code: "ASIDE_DOWN", detail: "프로필 목록을 읽지 못했습니다", checkedAt: now };
  const rows = pr.out.split("\n").map((l) => l.trim().split(/\t+| {2,}/)).filter((c) => c.length >= 2);
  const connected = new Set(rows.filter((c) => /connected/i.test(c[c.length - 1] ?? "") && !/disconnected|not connected/i.test(c[c.length - 1] ?? "")).map((c) => c[0] ?? ""));
  const first = rows.find((c) => c[0] && !/^PROFILE$/i.test(c[0]))?.[0];
  for (const s of [asideSpace()]) {
    const id = s.profileId ?? first;
    if (id && !connected.has(id)) return { ok: false, code: "ASIDE_DOWN", detail: "작업용 프로필이 연결되지 않았습니다", checkedAt: now, ...(account ? { account } : {}) };
  }
  return { ok: true, checkedAt: now, ...(account ? { account } : {}) };
}

function notifyOperator(msg: string): void {
  const now = Date.now();
  if (now - S.lastNotify < 30 * 60_000) return;
  S.lastNotify = now;
  if (process.platform === "darwin") execFile("osascript", ["-e", `display notification ${JSON.stringify(msg)} with title "번들메이커"`], () => undefined);
  else if (process.platform === "win32") execFile("msg", ["*", msg], () => undefined);
}

export async function refreshHealth(): Promise<Health> {
  S.checking ??= checkAside()
    .then((h) => {
      S.h = h;
      if (h.code === "ASIDE_LOGIN_REQUIRED") notifyOperator("서버 PC Aside 로그인이 필요합니다. Aside 앱에서 로그인해 주세요.");
      if (h.code === "ASIDE_DOWN") notifyOperator("서버 PC의 Aside가 꺼져 있거나 연결되지 않았습니다.");
      return h;
    })
    .finally(() => { S.checking = undefined; });
  return S.checking;
}

/** 감시 시작(한 번만): 즉시 1회 + 주기 확인 */
export function ensureHealthMonitor(): void {
  if (S.timer) return;
  void refreshHealth();
  S.timer = setInterval(() => void refreshHealth(), env.healthMs);
  S.timer.unref?.();
}
