// Aside CLI 출력 해석 (순수 함수 — 시험 가능). 형식은 `aside account status` / `aside host profiles` 의 현재 출력 기준이다.
type AsideState = "ok" | "login" | "down";
export type AsideInfo = { state: AsideState; account?: string; detail: string };

/** 실행 자체가 안 된 경우(앱·CLI 없음 등)인지 */
const notSignedRe = /not signed in|signed out/i;
const signedRe = /signed in/i;

export function parseAside(status: { code: number; out: string }, profiles: { code: number; out: string } | null, profileId: string): AsideInfo {
  const known = signedRe.test(status.out) || notSignedRe.test(status.out);
  if (status.code !== 0 && !known) return { state: "down", detail: "Aside 를 실행하지 못했습니다. Aside 앱을 켜 주세요." };
  if (notSignedRe.test(status.out) || !signedRe.test(status.out)) return { state: "login", detail: "Aside 계정 로그인이 필요합니다. Aside 앱에서 로그인해 주세요." };
  const account = (/\S+@\S+/.exec(status.out) ?? [])[0];
  const withAccount = <T extends object>(o: T): T & { account?: string } => (account ? { ...o, account } : o);
  if (!profiles || profiles.code !== 0) return withAccount({ state: "down" as const, detail: "Aside 브라우저 프로필 목록을 읽지 못했습니다. Aside 앱이 켜져 있는지 확인해 주세요." });
  const rows = profiles.out.split(/\r?\n/).map((l) => l.trim().split(/\t+| {2,}/)).filter((c) => c.length >= 2 && !/^PROFILE$/i.test(c[0] ?? ""));
  const row = profileId ? rows.find((c) => c[0] === profileId) : rows[0];
  if (!row) return withAccount({ state: "down" as const, detail: "사용할 Aside 브라우저 프로필을 찾지 못했습니다." });
  const st = row[row.length - 1] ?? "";
  if (!/^connected$/i.test(st)) return withAccount({ state: "down" as const, detail: "Aside 브라우저가 연결되지 않았습니다. Aside 앱의 브라우저 창을 켜 주세요." });
  return withAccount({ state: "ok" as const, detail: "Aside 정상 (계정 로그인됨 · 브라우저 연결됨)" });
}
