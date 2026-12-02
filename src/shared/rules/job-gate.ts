// 실제 등록을 시작해도 되는지 판단하는 순수 규칙. 서버가 요청마다 다시 확인한다(화면 확인만 믿지 않는다).
// 등록은 (1) 같은 상품의 성공한 미리보기가 있고 (2) 그 미리보기로 이미 등록을 시작한 적이 없고 (3) 사람이 확인창에서 [등록]을 눌렀을 때만.
export type GateJob = { id: string; cd: string; submit: boolean; state: "running" | "done" | "error"; previewOf?: string | undefined; endedAt: number | null };
export type GateResult = { ok: true } | { ok: false; reason: "NO_PREVIEW" | "PREVIEW_STALE" | "PREVIEW_USED" | "NOT_CONFIRMED" };

const PREVIEW_TTL_MS = 2 * 3600_000;

export function canRegister(jobs: readonly GateJob[], o: { cd: string; previewId: string | undefined; confirmed: boolean; now: number }): GateResult {
  if (!o.confirmed) return { ok: false, reason: "NOT_CONFIRMED" };
  const p = o.previewId ? jobs.find((j) => j.id === o.previewId) : undefined;
  if (!p || p.submit || p.state !== "done" || p.cd.toLowerCase() !== o.cd.toLowerCase()) return { ok: false, reason: "NO_PREVIEW" };
  if (p.endedAt === null || o.now - p.endedAt > PREVIEW_TTL_MS) return { ok: false, reason: "PREVIEW_STALE" };
  if (jobs.some((j) => j.previewOf === p.id && j.state !== "error")) return { ok: false, reason: "PREVIEW_USED" };
  return { ok: true };
}
