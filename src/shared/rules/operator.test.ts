import { describe, expect, it } from "vitest";
import { canRegister, type GateJob } from "./job-gate";
import { parseAside } from "./aside-status";

const done = (o: Partial<GateJob> = {}): GateJob => ({ id: "p1", cd: "FRRM02-bw3", submit: false, state: "done", endedAt: 1_000_000, ...o });
const ok = (jobs: GateJob[], o: Partial<Parameters<typeof canRegister>[1]> = {}) => canRegister(jobs, { cd: "FRRM02-bw3", previewId: "p1", confirmed: true, now: 1_001_000, ...o });

describe("등록 게이트(canRegister)", () => {
  it("성공한 미리보기 + 확인이 있으면 허용", () => expect(ok([done()])).toEqual({ ok: true }));
  it("확인창 확인이 없으면 거부", () => expect(ok([done()], { confirmed: false })).toEqual({ ok: false, reason: "NOT_CONFIRMED" }));
  it("미리보기 id 가 없거나 모르면 거부", () => {
    expect(ok([done()], { previewId: undefined })).toEqual({ ok: false, reason: "NO_PREVIEW" });
    expect(ok([done()], { previewId: "zzz" })).toEqual({ ok: false, reason: "NO_PREVIEW" });
  });
  it("실패했거나 진행 중인 미리보기는 거부", () => {
    expect(ok([done({ state: "error" })]).ok).toBe(false);
    expect(ok([done({ state: "running", endedAt: null })]).ok).toBe(false);
  });
  it("등록 작업을 미리보기로 쓰거나 다른 상품이면 거부", () => {
    expect(ok([done({ submit: true })]).ok).toBe(false);
    expect(ok([done()], { cd: "OTHER" })).toEqual({ ok: false, reason: "NO_PREVIEW" });
  });
  it("오래된 미리보기는 거부", () => expect(ok([done()], { now: 1_000_000 + 3 * 3600_000 })).toEqual({ ok: false, reason: "PREVIEW_STALE" }));
  it("같은 미리보기로 이미 등록을 시작했으면 거부(실패한 시도는 제외)", () => {
    expect(ok([done(), done({ id: "r1", submit: true, previewOf: "p1" })])).toEqual({ ok: false, reason: "PREVIEW_USED" });
    expect(ok([done(), done({ id: "r1", submit: true, previewOf: "p1", state: "error" })])).toEqual({ ok: true });
  });
});

describe("Aside 상태 해석(parseAside)", () => {
  const signedIn = { code: 0, out: "* u0  harrison@siliconii.net  signed in  profiles: Profile 0\n  provider: google\n" };
  const prof = (st: string) => ({ code: 0, out: `PROFILE\tLABEL\tSTATUS\nabc\t직장\t${st}\n` });
  it("로그인 + 프로필 연결이면 정상", () => expect(parseAside(signedIn, prof("connected"), "")).toMatchObject({ state: "ok", account: "harrison@siliconii.net" }));
  it("계정 로그아웃이면 login", () => expect(parseAside({ code: 0, out: "* u1  Local Account  signed out" }, null, "").state).toBe("login"));
  it("실행 실패면 down", () => expect(parseAside({ code: -1, out: "spawn aside ENOENT" }, null, "").state).toBe("down"));
  it("프로필이 연결되지 않았으면 down", () => expect(parseAside(signedIn, prof("disconnected"), "").state).toBe("down"));
  it("지정한 프로필이 없으면 down", () => expect(parseAside(signedIn, prof("connected"), "nope").state).toBe("down"));
});
