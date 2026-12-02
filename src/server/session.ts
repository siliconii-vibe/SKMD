import "server-only";
// 사용자 세션: 무작위 sid(httpOnly · SameSite=Lax 쿠키) ↔ 그 사용자의 로그인 세션(암호화 저장소). spec 5-2.
// 사용자 비밀번호는 저장하지 않는다. 디스크에는 sid 의 해시와 암호화한 로그인 세션(.data/state)만 남는다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { env } from "./env";
import { asideSpace } from "./slots";
import { deleteState } from "./session-store";
import type { Space } from "./aside";

export type Site = "cms" | "sk";
export type SiteState = "ok" | "login" | "error" | "check";
export type SiteLogin = { state: SiteState; user?: string | undefined; at: number };

export type Session = {
  hash: string;
  users: { cms?: string | undefined; sk?: string | undefined }; // 화면 표시용 계정 표시(알 수 있을 때만)
  lastUsed: number;
  created: number;
};

type PendingLogin = { startedAt: number };
type Handoff = { method: "cookie"; ok: boolean; note: string; at: number };

/** 사용자(세션)별 상태. 로그인 세션은 암호화 저장소(session-store)에 있고 여기에는 상태만 둔다. */
export type Slot = {
  key: string; // 세션 해시 — 암호화 저장소 파일 이름·작업 소유자 구분
  space: Space; // 모든 사용자가 같은 Aside 공간을 쓴다
  login: { cms: SiteLogin; sk: SiteLogin };
  pending: { cms?: PendingLogin; sk?: PendingLogin };
  /** Aside 로 세션을 옮겨 쓸 수 있는지 시험한 결과(사이트별) — 쿠키 값은 담지 않는다 */
  handoff: { cms?: Handoff; sk?: Handoff };
  /** 저장한 세션으로 서버가 직접 HTTP 요청이 되는지 점검한 결과 */
  http: { cms?: { ok: boolean; note: string }; sk?: { ok: boolean; note: string } };
};

const SID_COOKIE = "bm_sid";
const TTL15 = 15_000;

type Store = { sessions: Map<string, Session>; slots: Map<string, Slot>; secret: Buffer; loaded: boolean; cleaner?: NodeJS.Timeout };
const g = globalThis as unknown as { __bmStore?: Store };

function secretKey(): Buffer {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) return Buffer.from(fromEnv);
  try {
    fs.mkdirSync(env.dataDir, { recursive: true });
    const f = path.join(env.dataDir, "session.key");
    if (fs.existsSync(f)) return fs.readFileSync(f);
    const k = crypto.randomBytes(32);
    fs.writeFileSync(f, k, { mode: 0o600 });
    return k;
  } catch {
    return crypto.randomBytes(32);
  }
}

const emptyLogin = (): SiteLogin => ({ state: "check", at: 0 });

function store(): Store {
  if (!g.__bmStore) g.__bmStore = { sessions: new Map(), slots: new Map(), secret: secretKey(), loaded: false };
  const st = g.__bmStore;
  if (!st.loaded) { st.loaded = true; load(st); }
  return st;
}

const dataFile = () => path.join(env.dataDir, "sessions.json");

function load(st: Store): void {
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile(), "utf8")) as { sessions?: Session[] };
    for (const s of raw.sessions ?? []) {
      if (!s || typeof s.hash !== "string" || Date.now() - s.lastUsed > env.idleMs) { if (s?.hash) deleteState(s.hash); continue; }
      st.sessions.set(s.hash, s);
    }
  } catch { /* 처음 실행 */ }
}

function persist(): void {
  try {
    const st = store();
    fs.mkdirSync(env.dataDir, { recursive: true });
    fs.writeFileSync(dataFile(), JSON.stringify({ sessions: [...st.sessions.values()] }), { mode: 0o600 });
  } catch { /* 저장 실패는 무시 */ }
}

const hashSid = (sid: string): string => crypto.createHmac("sha256", store().secret).update(sid).digest("hex");

/** 요청의 쿠키로 세션을 찾는다. 없으면 null (만들지 않는다). */
export async function findSession(): Promise<Session | null> {
  const sid = (await cookies()).get(SID_COOKIE)?.value;
  if (!sid || sid.length < 20 || sid.length > 100) return null;
  const s = store().sessions.get(hashSid(sid));
  if (!s) return null;
  s.lastUsed = Date.now();
  return s;
}

/** 세션을 찾거나 새로 만들고, 새로 만들면 쿠키를 심는다 (Route Handler 에서만). */
export async function ensureSession(): Promise<Session> {
  const found = await findSession();
  if (found) return found;
  const sid = crypto.randomBytes(32).toString("base64url");
  const s: Session = { hash: hashSid(sid), users: {}, lastUsed: Date.now(), created: Date.now() };
  store().sessions.set(s.hash, s);
  (await cookies()).set(SID_COOKIE, sid, { httpOnly: true, sameSite: "lax", path: "/", secure: false, maxAge: Math.floor(env.idleMs / 1000) });
  persist();
  return s;
}

/** 이 세션의 상태. 개발 모드(운영자 세션)는 모든 접속이 하나를 공유한다. */
export function slotOf(s: Session): Slot {
  const st = store();
  const key = env.devOperator ? "operator" : s.hash;
  let slot = st.slots.get(key);
  if (!slot) {
    slot = { key, space: asideSpace(), login: { cms: emptyLogin(), sk: emptyLogin() }, pending: {}, handoff: {}, http: {} };
    if (env.devOperator) slot.space = { id: "operator", incognito: false };
    st.slots.set(key, slot);
  }
  return slot;
}

export function freshLogin(l: SiteLogin): boolean {
  return l.state !== "check" && Date.now() - l.at < TTL15;
}

export function setLogin(slot: Slot, site: Site, state: SiteState, user?: string): void {
  slot.login[site] = { state, user: user ?? slot.login[site].user, at: Date.now() };
}

function dropSession(s: Session): void {
  const st = store();
  st.sessions.delete(s.hash);
  st.slots.delete(s.hash);
  deleteState(s.hash);
  persist();
}

/** 8시간(기본) 동안 쓰이지 않은 세션과 저장된 로그인 세션을 지운다. */
export function startIdleCleaner(): void {
  const st = store();
  if (st.cleaner) return;
  st.cleaner = setInterval(() => {
    for (const s of [...st.sessions.values()]) if (Date.now() - s.lastUsed > env.idleMs) dropSession(s);
  }, 5 * 60_000);
  st.cleaner.unref?.();
}
