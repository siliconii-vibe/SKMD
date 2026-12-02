import "server-only";
// 구성품 대표 이미지 → 1000x1000 webp 번들 썸네일 1장 (기존 thumb.js 이식)
import { z } from "zod";
import { isFail } from "./aside";
import { runBlankPage } from "./catalog/headless";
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
async function composeDataUrls(dataUrls: string[]): Promise<ThumbResult> {
  // 합성은 사이트 로그인이 필요 없는 빈 페이지의 캔버스에서 한다(헤드리스 Chrome)
  const r = await runBlankPage(dataUrls, draw);
  if (isFail(r)) throw new Error("webp 변환 " + r.error);
  const v = drawSchema.safeParse(r);
  if (!v.success || !v.data.url.startsWith("data:image/webp")) throw new Error("webp 변환");
  return { webp: Buffer.from(v.data.url.split(",")[1] ?? "", "base64"), cards: v.data.cards, margin: v.data.margin };
}

/** 구성품 이미지 주소 → 썸네일. 이미지 호스트는 허용 목록만 받는다. */
export async function compose(_ctx: Ctx, items: ThumbItem[]): Promise<ThumbResult> {
  const urls = expandThumbItems(items);
  const map = new Map<string, string>();
  for (const u of new Set(urls)) {
    const b = await fetchImage(u);
    map.set(u, `data:${detectMime(b)};base64,${b.toString("base64")}`);
  }
  return composeDataUrls(urls.map((u) => map.get(u) ?? ""));
}
