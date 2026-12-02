import "server-only";
// 사용자 세션: 무작위 sid(httpOnly · SameSite=Lax 쿠키) ↔ 그 사용자 전용 Aside 브라우저 공간(슬롯). spec 5-2.
// 사용자 비밀번호·사이트 쿠키는 저장하지 않는다. 디스크에 남기는 것은 sid 의 해시, 슬롯 번호, 화면용 아이디 표시뿐이다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { env } from "./env";
import { slotDefs } from "./slots";
import type { Space } from "./aside";

export type Site = "cms" | "sk";
export type SiteState = "ok" | "login" | "error" | "check";
export type SiteLogin = { state: SiteState; user?: string | undefined; at: number };

export type Session = {
  hash: string;
  slotId: string | null;
  users: { cms?: string | undefined; sk?: string | undefined }; // 로그인할 때 입력한 아이디(화면 표시용). 비밀번호는 저장하지 않는다.
  lastUsed: number;
  created: number;
};

export type Slot = {
  space: Space;
  owner: string | null; // 세션 해시
  /** 마지막으로 확인한 사이트별 로그인 상태(15초 보관) */
  login: { cms: SiteLogin; sk: SiteLogin };
  /** 이전 사용자의 로그인이 남은 것으로 보여 배정하지 않는 슬롯 */
  dirty: boolean;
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
  if (!g.__bmStore) {
    g.__bmStore = { sessions: new Map(), slots: new Map(), secret: secretKey(), loaded: false };
  }
  const st = g.__bmStore;
  for (const d of slotDefs()) {
    if (!st.slots.has(d.id)) st.slots.set(d.id, { space: d, owner: null, login: { cms: emptyLogin(), sk: emptyLogin() }, dirty: false });
  }
  if (!st.loaded) { st.loaded = true; load(st); }
  return st;
}

const dataFile = () => path.join(env.dataDir, "sessions.json");

function load(st: Store): void {
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile(), "utf8")) as { sessions?: Session[] };
    for (const s of raw.sessions ?? []) {
      if (!s || typeof s.hash !== "string" || Date.now() - s.lastUsed > env.idleMs) continue;
      const slot = s.slotId ? st.slots.get(s.slotId) : undefined;
      if (s.slotId && (!slot || slot.owner)) continue;
      st.sessions.set(s.hash, s);
      if (slot) slot.owner = s.hash;
    }
  } catch { /* 처음 실행 */ }
}

export function persist(): void {
  try {
    const st = store();
    fs.mkdirSync(env.dataDir, { recursive: true });
    fs.writeFileSync(dataFile(), JSON.stringify({ sessions: [...st.sessions.values()] }), { mode: 0o600 });
  } catch { /* 저장 실패는 무시 */ }
}

export const hashSid = (sid: string): string => crypto.createHmac("sha256", store().secret).update(sid).digest("hex");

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
  const s: Session = { hash: hashSid(sid), slotId: null, users: {}, lastUsed: Date.now(), created: Date.now() };
  store().sessions.set(s.hash, s);
  (await cookies()).set(SID_COOKIE, sid, { httpOnly: true, sameSite: "lax", path: "/", secure: false, maxAge: Math.floor(env.idleMs / 1000) });
  persist();
  return s;
}

export function getSlot(id: string | null): Slot | undefined {
  return id ? store().slots.get(id) : undefined;
}

export function allSlots(): Slot[] {
  return [...store().slots.values()];
}

export function allSessions(): Session[] {
  return [...store().sessions.values()];
}

/** 이 세션이 쓰는 공간. 개발 모드(운영자 세션)는 모두 같은 공간. */
export function spaceOf(s: Session): Space | null {
  if (env.devOperator) return store().slots.get("operator")?.space ?? null;
  return getSlot(s.slotId)?.space ?? null;
}

export function slotOf(s: Session): Slot | undefined {
  return env.devOperator ? store().slots.get("operator") : getSlot(s.slotId);
}

export function bindSlot(s: Session, slot: Slot): void {
  slot.owner = s.hash;
  s.slotId = slot.space.id;
  slot.login = { cms: emptyLogin(), sk: emptyLogin() };
  persist();
}

export function releaseSlot(s: Session, dirty: boolean): void {
  const slot = getSlot(s.slotId);
  if (slot && slot.owner === s.hash) { slot.owner = null; slot.dirty = dirty; slot.login = { cms: emptyLogin(), sk: emptyLogin() }; }
  s.slotId = null;
  s.users = {};
  persist();
}

export function freshLogin(l: SiteLogin): boolean {
  return l.state !== "check" && Date.now() - l.at < TTL15;
}

export function setLogin(slot: Slot, site: Site, state: SiteState, user?: string): void {
  slot.login[site] = { state, user: user ?? slot.login[site].user, at: Date.now() };
}

export function dropSession(s: Session): void {
  store().sessions.delete(s.hash);
  persist();
}

/** 8시간(기본) 동안 쓰이지 않은 세션을 정리한다. 실제 로그아웃은 onIdle 이 맡는다. */
export function startIdleCleaner(onIdle: (s: Session, slot: Slot | undefined) => Promise<void>): void {
  const st = store();
  if (st.cleaner) return;
  st.cleaner = setInterval(() => {
    for (const s of [...st.sessions.values()]) {
      if (Date.now() - s.lastUsed > env.idleMs) void onIdle(s, getSlot(s.slotId)).finally(() => dropSession(s));
    }
  }, 5 * 60_000);
  st.cleaner.unref?.();
}
