import "server-only";
// 구성품 대표 이미지 → 1000x1000 webp 번들 썸네일 1장 (기존 thumb.js 이식)
import { z } from "zod";
import { runInTab, isFail, type Fail } from "./aside";
import { env } from "./env";
import type { Ctx } from "./guard";
import { draw } from "./thumb-draw";
import { detectMime, expandThumbItems, type ThumbItem } from "@/shared/rules/thumb";

async function fetchImage(u: string): Promise<Buffer> {
  const x = new URL(u);
  if (x.protocol !== "https:" || x.hostname !== env.imageHost) throw new Error("허용되지 않은 이미지 주소");
  const r = await fetch(x, { redirect: "error", signal: AbortSignal.timeout(20000) });
  const b = Buffer.from(await r.arrayBuffer());
  if (!r.ok || b.length > 15e6 || !detectMime(b)) throw new Error("이미지 다운로드");
  return b;
}

const drawSchema = z.object({ url: z.string(), cards: z.number(), margin: z.number() });
export type ThumbResult = { webp: Buffer; cards: number; margin: number };

/** 이미 받아 둔 이미지(data URL)들로 합성 — Aside 백그라운드 탭(빈 페이지)의 캔버스에서 한다. */
export async function composeDataUrls(ctx: Pick<Ctx, "space">, dataUrls: string[]): Promise<ThumbResult> {
  const r = await runInTab({
    space: ctx.space, url: "about:blank", args: dataUrls, helpers: { draw }, schema: drawSchema, title: "번들 썸네일 합성",
    job: async (t, A, H) => t.evaluate(H.draw, A),
  });
  if (isFail(r) || !String(r.url).startsWith("data:image/webp")) throw new Error("webp 변환" + (isFail(r) ? " " + r.error : ""));
  return { webp: Buffer.from(r.url.split(",")[1] ?? "", "base64"), cards: r.cards, margin: r.margin };
}

/** 구성품 이미지 주소 → 썸네일. 이미지 호스트는 허용 목록만 받는다. */
export async function compose(ctx: Ctx, items: ThumbItem[]): Promise<ThumbResult> {
  const urls = expandThumbItems(items);
  const map = new Map<string, string>();
  for (const u of new Set(urls)) {
    const b = await fetchImage(u);
    map.set(u, `data:${detectMime(b)};base64,${b.toString("base64")}`);
  }
  return composeDataUrls(ctx, urls.map((u) => map.get(u) ?? ""));
}

export type { Fail };
