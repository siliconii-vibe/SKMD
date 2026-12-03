import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// 데이터 폴더는 임시 폴더로 (실제 데이터 폴더를 건드리지 않는다). env 는 import 시점에 읽는다.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bm-test-"));
process.env.BM_DATA_DIR = tmp;

const { startBundleJob, listJobs, resetJobsForTest } = await import("./jobs");
const { asideCommand, resolveAsideBin } = await import("./aside-cli");
const { asideLaunchCommand, resolveAsideApp } = await import("./aside-launch");
import type { BundleOutcome } from "./bundle";

const fakeOutcome = (cd: string): BundleOutcome => ({ webp: Buffer.from("x"), res: { sku: cd, brand: "B", name: "N", weight: 1, measure: 1, price: 1000, cust: 1000, stock: 3, stockBy: "t", sellable: 3, category: "c", warn: [] } });
const wait = async (): Promise<void> => { for (let i = 0; i < 100 && listJobs().some((j) => j.state === "running"); i++) await new Promise((r) => setTimeout(r, 10)); };

describe("미리보기 → 확인 → 등록 게이트 (가짜 실행기, Aside 호출 없음)", () => {
  it("미리보기 없이는 등록 실행기가 절대 호출되지 않는다", async () => {
    resetJobsForTest();
    const run = vi.fn(async (cd: string) => fakeOutcome(cd));
    expect(startBundleJob({ cd: "A1", submit: true, confirmed: true }, { run })).toMatchObject({ gate: { reason: "NO_PREVIEW" } });
    expect(startBundleJob({ cd: "A1", submit: true, previewId: "nope", confirmed: true }, { run })).toMatchObject({ gate: { reason: "NO_PREVIEW" } });
    expect(run).not.toHaveBeenCalled();
  });

  it("미리보기 성공 → 확인 없으면 거부 → 확인하면 submit=true 로 한 번만 실행", async () => {
    resetJobsForTest();
    const run = vi.fn(async (cd: string, _submit: boolean) => fakeOutcome(cd));
    const p = startBundleJob({ cd: "A1", submit: false }, { run });
    if (!("job" in p)) throw new Error("미리보기가 시작되지 않음");
    expect(run).toHaveBeenLastCalledWith("A1", false, expect.any(Function));
    await wait();
    expect(listJobs().find((j) => j.id === p.job.id)).toMatchObject({ state: "done", hasThumb: true });
    expect(startBundleJob({ cd: "A1", submit: true, previewId: p.job.id, confirmed: false }, { run })).toMatchObject({ gate: { reason: "NOT_CONFIRMED" } });
    expect(run).toHaveBeenCalledTimes(1);
    const r = startBundleJob({ cd: "A1", submit: true, previewId: p.job.id, confirmed: true }, { run });
    expect("job" in r).toBe(true);
    expect(run).toHaveBeenLastCalledWith("A1", true, expect.any(Function));
    await wait();
    expect(startBundleJob({ cd: "A1", submit: true, previewId: p.job.id, confirmed: true }, { run })).toMatchObject({ gate: { reason: "PREVIEW_USED" } });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("실패한 미리보기로는 등록할 수 없고, 작업 중에는 새 작업을 받지 않는다", async () => {
    resetJobsForTest();
    const bad = vi.fn(async () => ({ error: "SK_NONE" as const }));
    const p = startBundleJob({ cd: "A2", submit: false }, { run: bad });
    if (!("job" in p)) throw new Error("시작 안 됨");
    expect(startBundleJob({ cd: "A3", submit: false }, { run: bad })).toEqual({ error: "BUSY" });
    await wait();
    expect(listJobs().find((j) => j.id === p.job.id)?.state).toBe("error");
    expect(startBundleJob({ cd: "A2", submit: true, previewId: p.job.id, confirmed: true }, { run: bad })).toMatchObject({ gate: { reason: "NO_PREVIEW" } });
  });
});

describe("무컨펌 등록 (개발지침 §3 예외)", () => {
  it("noConfirm 이면 미리보기 없이 submit=true 로 실행하고 작업에 표시한다", async () => {
    resetJobsForTest();
    const run = vi.fn(async (cd: string, _submit: boolean) => fakeOutcome(cd));
    const r = startBundleJob({ cd: "N1", submit: true, noConfirm: true }, { run });
    if (!("job" in r)) throw new Error("무컨펌 등록이 시작되지 않음");
    expect(run).toHaveBeenLastCalledWith("N1", true, expect.any(Function));
    expect(r.job).toMatchObject({ submit: true, noConfirm: true });
    await wait();
  });
  it("noConfirm 없이는 여전히 게이트가 막고, 미리보기(submit=false)에는 noConfirm 이 붙지 않는다", async () => {
    resetJobsForTest();
    const run = vi.fn(async (cd: string) => fakeOutcome(cd));
    expect(startBundleJob({ cd: "N2", submit: true }, { run })).toMatchObject({ gate: { reason: "NOT_CONFIRMED" } });
    const p = startBundleJob({ cd: "N2", submit: false, noConfirm: true }, { run });
    if (!("job" in p)) throw new Error("시작 안 됨");
    expect(p.job.noConfirm).toBeUndefined();
    await wait();
  });
});

describe("Aside 실행 파일(윈도우 대응)", () => {
  it(".cmd 는 cmd.exe /c 로 감싸고 .exe 는 그대로 실행", () => {
    expect(asideCommand(["mcp"], "C:\\x\\aside.cmd", "win32")).toMatchObject({ args: ["/d", "/s", "/c", "C:\\x\\aside.cmd", "mcp"] });
    expect(asideCommand(["mcp"], "C:\\x\\aside.exe", "win32")).toEqual({ command: "C:\\x\\aside.exe", args: ["mcp"] });
    expect(asideCommand(["mcp"], "/usr/bin/aside", "linux")).toEqual({ command: "/usr/bin/aside", args: ["mcp"] });
  });
  it("PATH 에서 aside.cmd 를 찾는다 (path.join 사용)", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bm-bin-"));
    fs.writeFileSync(path.join(dir, "aside.cmd"), "@echo off\r\n");
    expect(resolveAsideBin("aside", "win32", dir)).toBe(path.join(dir, "aside.cmd"));
    expect(resolveAsideBin("nothere", "linux", dir)).toBe("nothere");
  });
});

describe("Aside 앱 켜기 (가짜 파일 확인, 실제 실행 없음)", () => {
  it("macOS 는 open -a Aside, 그 밖은 앱 경로가 있을 때만", () => {
    expect(asideLaunchCommand("darwin", null)).toEqual({ command: "open", args: ["-a", "Aside"] });
    expect(asideLaunchCommand("win32", "C:\\x\\Aside.exe")).toEqual({ command: "C:\\x\\Aside.exe", args: [] });
    expect(asideLaunchCommand("win32", null)).toBeNull();
    expect(asideLaunchCommand("linux", null)).toBeNull();
  });
  it("윈도우 경로: ASIDE_APP 우선, 다음 설치 위치 순서, 없으면 null", () => {
    const L = "C:\\Users\\u\\AppData\\Local";
    const opt = (files: string[], app = "") => ({ app, localAppData: L, programFiles: "C:\\Program Files", exists: (f: string) => files.includes(f) });
    expect(resolveAsideApp("win32", opt(["D:\\my\\Aside.exe"], "D:\\my\\Aside.exe"))).toBe("D:\\my\\Aside.exe");
    expect(resolveAsideApp("win32", opt([L + "\\Programs\\Aside\\Aside.exe", "C:\\Program Files\\Aside\\Aside.exe"]))).toBe(L + "\\Programs\\Aside\\Aside.exe");
    expect(resolveAsideApp("win32", opt(["C:\\Program Files\\Aside\\Aside.exe"]))).toBe("C:\\Program Files\\Aside\\Aside.exe");
    expect(resolveAsideApp("win32", opt([], "D:\\nope.exe"))).toBeNull();
    expect(resolveAsideApp("darwin", opt([]))).toBeNull();
  });
});
