import "server-only";
// Playwright 로그인에서 얻은 세션(쿠키)을 사용자(세션)·사이트별로 암호화해 디스크에 둔다. (.data/ 는 gitignore)
// AES-256-GCM, 키는 .env.local 의 SESSION_ENC_KEY(32자 이상) — 없으면 .data/session.key 를 쓴다. 비밀번호는 저장하지 않는다. 쿠키 값은 로그에 남기지 않는다.
// 로그아웃 · 8시간 미사용 때 지운다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { env } from "./env";
import type { CookieMeta } from "./handoff";

const dir = () => path.join(env.dataDir, "state");
const file = (slotId: string, site: string) => path.join(dir(), `${slotId}-${site}.enc`);

function key(): Buffer {
  const e = process.env.SESSION_ENC_KEY;
  if (e && e.length >= 32) return crypto.createHash("sha256").update(e).digest();
  const f = path.join(env.dataDir, "session.key");
  fs.mkdirSync(env.dataDir, { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32), { mode: 0o600 });
  return crypto.createHash("sha256").update(fs.readFileSync(f)).digest();
}

export function saveState(slotId: string, site: string, cookies: CookieMeta[]): void {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify({ cookies, at: Date.now() }), "utf8"), c.final()]);
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(slotId, site), Buffer.concat([iv, c.getAuthTag(), enc]), { mode: 0o600 });
}

export function loadState(slotId: string, site: string): CookieMeta[] | null {
  try {
    const b = fs.readFileSync(file(slotId, site));
    const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const j = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")) as { cookies?: CookieMeta[] };
    return Array.isArray(j.cookies) ? j.cookies : null;
  } catch { return null; }
}

export function deleteState(slotId: string, site?: string): void {
  for (const s of site ? [site] : ["cms", "sk"]) { try { fs.rmSync(file(slotId, s), { force: true }); } catch { /* 없음 */ } }
}
