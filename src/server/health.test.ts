import { describe, expect, it, vi } from "vitest";

vi.mock("./slots", () => ({ asideSpace: () => ({ id: "aside", incognito: true }) }));
const { checkAside } = await import("./health");

const noWait = () => Promise.resolve();
const PROFILES = "PROFILE\tLABEL\tSTATUS\nabc\t운영자\tconnected\n";

describe("Aside 상태 감시", () => {
  it("정상", async () => {
    const run = vi.fn(async (_c: string, a: string[]) => (a[0] === "account" ? { code: 0, out: "* u0  a@b.net  signed in  profiles: Profile 0" } : { code: 0, out: PROFILES }));
    const h = await checkAside(run, noWait);
    expect(h.ok).toBe(true);
  });
  it("꺼져 있으면 재실행을 1회 시도하고 실패하면 ASIDE_DOWN", async () => {
    const calls: string[] = [];
    const run = async (c: string, a: string[]) => { calls.push(c + " " + a.join(" ")); return { code: -1, out: "spawn ENOENT" }; };
    const h = await checkAside(run, noWait);
    expect(h).toMatchObject({ ok: false, code: "ASIDE_DOWN" });
    expect(calls.filter((x) => x.startsWith("open")).length).toBe(process.platform === "darwin" ? 1 : 0);
  });
  it("계정 로그아웃이면 ASIDE_LOGIN_REQUIRED", async () => {
    const run = async () => ({ code: 0, out: "no active account: not signed in" });
    expect((await checkAside(run, noWait)).code).toBe("ASIDE_LOGIN_REQUIRED");
  });
  it("작업용 프로필이 연결 안 되면 ASIDE_DOWN", async () => {
    const run = async (_c: string, a: string[]) => (a[0] === "account" ? { code: 0, out: "signed in" } : { code: 0, out: "PROFILE\tLABEL\tSTATUS\nabc\tx\tdisconnected\n" });
    expect((await checkAside(run, noWait)).code).toBe("ASIDE_DOWN");
  });
});
