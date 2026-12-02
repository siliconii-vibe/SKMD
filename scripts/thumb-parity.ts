// 썸네일 합성 동등성: 기존(legacy/thumb.js) draw 와 새 draw 에 같은 합성 입력(캔버스로 만든 가짜 제품 사진)을 넣어 결과를 비교한다.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import { z } from "zod";
import { runInTab } from "../src/server/aside";
import { slotDefs } from "../src/server/slots";
import { draw } from "../src/server/thumb-draw";

const require = createRequire(import.meta.url);
const oldDraw = (require("../legacy/thumb.js") as { draw: (i: string[]) => unknown }).draw;
const res = z.object({ url: z.string(), cards: z.number(), margin: z.number() });

async function main() {
  const space = slotDefs()[0]!;
  const imgs = await runInTab({
    space, url: "about:blank", args: null, schema: z.array(z.string()), title: "합성 입력",
    job: async (t) => t.evaluate(() => {
      const mk = (draw2: (g: CanvasRenderingContext2D) => void, bg: boolean) => { const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d")!; g.fillStyle = bg ? "#e8c8a0" : "#fff"; g.fillRect(0, 0, 600, 800); draw2(g); return c.toDataURL("image/png"); };
      const bottle = (g: CanvasRenderingContext2D) => { g.fillStyle = "#2a6"; g.fillRect(220, 150, 160, 500); g.fillStyle = "#222"; g.fillRect(260, 90, 80, 70); };
      const tube = (g: CanvasRenderingContext2D) => { g.fillStyle = "#c33"; g.fillRect(200, 250, 200, 400); };
      return [mk(bottle, false), mk(tube, false), mk(bottle, true)];
    }),
  });
  if ("error" in imgs) throw new Error(JSON.stringify(imgs));
  const run = (fn: unknown, label: string) => runInTab({ space, url: "about:blank", args: imgs, helpers: { f: fn as typeof draw }, schema: res, title: label, job: async (t, A, H) => t.evaluate(H.f, A) });
  const a = await run(oldDraw, "기존 draw");
  const b = await run(draw, "새 draw");
  if ("error" in a || "error" in b) throw new Error(JSON.stringify({ a, b }));
  const h = (s: string) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 12);
  console.log("기존:", { cards: a.cards, margin: a.margin, bytes: a.url.length, sha: h(a.url) });
  console.log("새  :", { cards: b.cards, margin: b.margin, bytes: b.url.length, sha: h(b.url) });
  console.log(a.url === b.url ? "같음(바이트 동일)" : a.cards === b.cards && a.margin === b.margin ? "다름: 값 같음, 인코딩 바이트 차이" : "다름");
  process.exit(0);
}
void main();
