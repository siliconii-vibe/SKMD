import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { catalogSchema, type Action } from "./schema";

// actions/**/*.yaml 을 읽어 zod 로 검증한다(처음 한 번). 형식이 틀리면 어느 파일인지 알려 주며 멈춘다.
const g = globalThis as unknown as { __bmCatalog?: Map<string, Action> };

export function loadCatalog(dir = path.join(process.cwd(), "actions")): Map<string, Action> {
  if (g.__bmCatalog && dir.endsWith("actions")) return g.__bmCatalog;
  const out = new Map<string, Action>();
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.ya?ml$/.test(e.name)) continue;
      const r = catalogSchema.safeParse(parse(fs.readFileSync(p, "utf8")));
      if (!r.success) throw new Error(`액션 카탈로그 형식 오류 (${path.relative(dir, p)}): ${r.error.issues.slice(0, 3).map((i) => i.path.join(".") + " " + i.message).join("; ")}`);
      for (const a of r.data) { if (out.has(a.id)) throw new Error(`액션 id 중복: ${a.id}`); out.set(a.id, a); }
    }
  };
  walk(dir);
  if (dir.endsWith("actions")) g.__bmCatalog = out;
  return out;
}

export function getAction(id: string): Action {
  const a = loadCatalog().get(id);
  if (!a) throw new Error(`액션 없음: ${id}`);
  return a;
}
