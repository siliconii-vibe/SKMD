import "server-only";
// 서버 PC 의 Aside 데스크톱 앱 켜기 (셸 없음, 인자는 모두 고정값).
//  - macOS: `open -a Aside` (이미 켜져 있으면 앞으로 가져온다)
//  - 윈도우: Aside 실행 파일을 분리 실행. ASIDE_APP → 알려진 설치 위치 순으로 찾는다.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { env } from "./env";
import type { Cmd } from "./aside-cli";

/** 윈도우에서 Aside 앱 실행 파일을 찾는다. exists 는 시험용으로 바꿀 수 있다. 못 찾으면 null */
export function resolveAsideApp(
  platform: NodeJS.Platform = process.platform,
  o: { app?: string; localAppData?: string; programFiles?: string; exists?: (f: string) => boolean } = {},
): string | null {
  if (platform !== "win32") return null;
  const exists = o.exists ?? ((f: string) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
  const app = o.app ?? env.asideApp;
  if (app && exists(app)) return app;
  const local = o.localAppData ?? process.env.LOCALAPPDATA;
  const pf = o.programFiles ?? process.env.ProgramFiles;
  const dirs = [local && path.win32.join(local, "Programs", "Aside"), local && path.win32.join(local, "Aside"), pf && path.win32.join(pf, "Aside")].filter((d): d is string => !!d);
  for (const d of dirs) { const f = path.win32.join(d, "Aside.exe"); if (exists(f)) return f; }
  return null;
}

/** 플랫폼별 실행 명령. 지원하지 않거나 앱을 못 찾으면 null */
export function asideLaunchCommand(platform: NodeJS.Platform = process.platform, appPath: string | null = resolveAsideApp(platform), url?: string): Cmd | null {
  const extra = url ? [url] : [];
  if (platform === "darwin") return { command: "open", args: ["-a", "Aside", ...extra] };
  if (platform === "win32") return appPath ? { command: appPath, args: extra } : null;
  return null;
}

export type LaunchResult = "launched" | "not_found" | "failed";

/** url 을 주면 그 주소를 운영자가 보는 Aside 창의 새 탭으로 연다(자동화용 탭은 화면에 보이지 않으므로 로그인 화면은 이 방법으로 연다). */
export function launchAsideApp(platform: NodeJS.Platform = process.platform, url?: string): Promise<LaunchResult> {
  const c = asideLaunchCommand(platform, resolveAsideApp(platform), url);
  if (!c) return Promise.resolve("not_found");
  return new Promise((resolve) => {
    if (platform === "darwin") {
      execFile(/*turbopackIgnore: true*/ c.command, c.args, { timeout: 10_000 }, (err) => resolve(err ? "failed" : "launched"));
      return;
    }
    try {
      const p = spawn(/*turbopackIgnore: true*/ c.command, c.args, { detached: true, stdio: "ignore" });
      p.once("error", () => resolve("failed"));
      p.once("spawn", () => { p.unref(); resolve("launched"); });
    } catch { resolve("failed"); }
  });
}
