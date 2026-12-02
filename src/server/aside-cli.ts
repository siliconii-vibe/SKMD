import "server-only";
// Aside 실행 파일 찾기·실행. 윈도우에서는 aside.exe 또는 aside.cmd(npm 방식 설치)일 수 있다.
// .cmd/.bat 는 셸 없이 직접 실행할 수 없으므로 cmd.exe /c 로 감싼다(인자는 모두 이 코드의 고정값).
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { env } from "./env";

export type Cmd = { command: string; args: string[] };
export type CliResult = { code: number; out: string };

/** PATH·알려진 설치 위치에서 실행 파일을 찾는다. 못 찾으면 이름 그대로 돌려준다(실행 때 오류가 난다). */
export function resolveAsideBin(bin: string = env.asideBin, platform: NodeJS.Platform = process.platform, pathEnv: string = process.env.PATH ?? process.env.Path ?? ""): string {
  if (path.isAbsolute(bin) && fs.existsSync(bin)) return bin;
  const exts = platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""];
  const dirs = pathEnv.split(platform === "win32" ? ";" : ":").filter(Boolean);
  if (platform === "win32") {
    const local = process.env.LOCALAPPDATA;
    if (local) dirs.push(path.join(local, "Programs", "Aside"), path.join(local, "Aside"));
    const pf = process.env.ProgramFiles;
    if (pf) dirs.push(path.join(pf, "Aside"));
  }
  for (const d of dirs) for (const e of exts) {
    const f = path.join(d, bin + e);
    try { if (fs.statSync(f).isFile()) return f; } catch { /* 없음 */ }
  }
  return bin;
}

/** 실행할 명령으로 바꾼다 (.cmd/.bat 는 cmd.exe /d /s /c 로 감쌈) */
export function asideCommand(args: string[], bin: string = resolveAsideBin(), platform: NodeJS.Platform = process.platform): Cmd {
  if (platform === "win32" && /\.(cmd|bat)$/i.test(bin)) return { command: process.env.ComSpec ?? "cmd.exe", args: ["/d", "/s", "/c", bin, ...args] };
  return { command: bin, args };
}

export function runAside(args: string[], timeoutMs = 15_000): Promise<CliResult> {
  const c = asideCommand(args);
  return new Promise((resolve) => {
    execFile(/*turbopackIgnore: true*/ c.command, c.args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      const out = String(stdout) + String(stderr);
      if (!err) return resolve({ code: 0, out });
      const code = typeof (err as { code?: unknown }).code === "number" ? (err as { code: number }).code : -1;
      resolve({ code, out: out || err.message });
    });
  });
}
