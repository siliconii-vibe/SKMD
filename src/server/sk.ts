import "server-only";
// 스타일코리안 어드민: 구성상품 읽기 → 새 상품 폼 채우기 → (요청한 경우에만) 등록
// 운영자가 Aside 에 로그인해 둔 스타일코리안 세션으로 읽고 쓴다.
// 실제 등록(submit)은 호출한 쪽이 사람의 확인을 받은 뒤에만 true 로 부른다. 기본은 항상 시험 입력(저장 안 함).
import { z } from "zod";
import { runInTab, isFail, type Fail } from "./aside";
import type { BundleDraft, BundleForm, SetJobRow, SkItem } from "@/shared/types";

const findSchema = z.object({ rows: z.array(z.object({ id: z.string().nullable(), avail: z.number().nullable() })) });

/** SKU가 정확히 일치하는 행 */
export function find(code: string): Promise<z.infer<typeof findSchema> | Fail> {
  return runInTab({
    url: "about:blank", args: { code }, schema: findSchema, title: "스타일코리안 SKU 검색",
    job: async (t, A) => {
      await t.goto(BASE + "?q=" + encodeURIComponent(A.code) + "&isOnSale=all", { waitUntil: "domcontentloaded" });
      const st = await state(t, () => /상품 목록\s*\(\s*[\d,]+\s*건/.test(document.body.innerText));
      if (st !== "ok") return fail(st);
      let prev = "", same = 0;
      for (let i = 0; i < 40 && same < 6; i++) {
        const s = await t.evaluate(() => (document.querySelector("main") as HTMLElement).innerText);
        same = s === prev ? same + 1 : 0; prev = s; await sleep(300);
      }
      if (same < 6) return { error: "SK_TIMEOUT" as const };
      return { rows: await t.evaluate((v: string) => [...document.querySelectorAll("tr")].filter((r) => [...r.querySelectorAll("button")].some((b) => (b.textContent ?? "").trim() === v)).map((r) => {
        const a = [...r.querySelectorAll("a")].find((x) => /\/admin\/products\/\d+\/edit/.test(x.getAttribute("href") || ""));
        const cm = [...r.querySelectorAll("td")].map((c) => /^([\d,]+)\/([\d,]+)$/.exec(c.innerText.replace(/\s+/g, ""))).find(Boolean) || /([\d,]+)\s*\/\s*([\d,]+)/.exec(r.innerText);
        const href = a ? a.getAttribute("href") : null;
        return { id: href ? ((href.match(/\d+/) ?? [])[0] ?? null) : null, avail: cm ? Number((cm[1] ?? "").replace(/,/g, "")) : null };
      }), A.code) };
    },
  });
}

const boardRowSchema = z.object({
  sku: z.string(), name: z.string(), itId: z.string(), shop: z.string(), thumb: z.string(), cat1: z.string(), cat2: z.string(),
  price: z.number().nullable(), msrp: z.number().nullable(), pct: z.number().nullable(), avail: z.number().nullable(), total: z.number().nullable(), hold: z.number().nullable(),
  sale: z.boolean(), show: z.boolean(), manual: z.boolean(), soldout: z.boolean(),
});
const detailManySchema = z.object({ rows: z.record(z.string(), boardRowSchema.nullable()) });
export type SkListRow = z.infer<typeof boardRowSchema>;

/**
 * 스타일코리안 어드민의 상품 목록 API(/admin/api/v2/admin/products?search=)를 같은 출처의 API 전용 탭에서 직접 불러, SKU가 정확히 일치하는 상품의 표시값을 읽는다. 읽기 전용.
 * 화면을 띄우지 않고 20개씩 동시에 부르므로 수십 건도 몇 초면 끝난다(예전 화면 방식은 코드당 3~5초씩 차례로). 어드민에 없으면 null.
 */
export function productsByCodes(codes: string[]): Promise<{ rows: Record<string, SkListRow | null> } | Fail> {
  return runInTab({
    url: "about:blank", noTab: true, args: { codes }, schema: detailManySchema, title: "스타일코리안 상품 조회 (API)",
    job: async (_t, A) => {
      const tab = await apiTab(SK, "/api/v2/admin/auth/me");
      return tab.evaluate(async (codes: string[]) => {
        const n = (v: unknown) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(v));
        const rows: Record<string, SkListRow | null> = {};
        let login = false, bad = false;
        for (let i = 0; i < codes.length; i += 20) {
          await Promise.all(codes.slice(i, i + 20).map(async (code) => {
            const r = await fetch("/admin/api/v2/admin/products?" + new URLSearchParams({ page: "1", limit: "100", search: code, searchField: "all" }).toString(), { credentials: "include" });
            if (r.status === 401 || r.status === 403) { login = true; return; }
            if (!r.ok) { bad = true; return; }
            const j = (await r.json()) as { products?: Record<string, unknown>[] };
            const p = (j.products ?? []).find((x) => String(x.sku ?? "").toLowerCase() === code.toLowerCase());
            if (!p) { rows[code] = null; return; }
            const imgs = Array.isArray(p.images) ? (p.images as { url?: unknown }[]) : [];
            const sp = String(p.shopPath ?? "");
            rows[code] = {
              sku: String(p.sku), name: String(p.name ?? ""), itId: String(p.id ?? ""), shop: sp ? "https://www.stylekorean.com" + sp : "", thumb: String(imgs[0]?.url ?? ""),
              cat1: String(p.subcategory2Name ?? ""), cat2: [p.categoryName, p.subcategoryName].filter(Boolean).join(" › "),
              price: n(p.price), msrp: n(p.compareAtPrice), pct: n(p.discountRate), avail: n(p.availableStock), total: n(p.stock), hold: n(p.totalHoldQuantity),
              sale: !!p.isOnSale, show: !!p.isDisplayed, manual: !!p.isManualStock, soldout: !!p.isSoldOut,
            };
          }));
        }
        if (login) return { error: "SK_LOGIN_REQUIRED" as const };
        if (bad) return { error: "SK_TIMEOUT" as const };
        return { rows };
      }, A.codes);
    },
  });
}

const FIELDS = ["it_id", "it_stock_qty", "ca_id3", "s2_product_code", "s2_weight", "s2_prod_measure", "brandIdx", "it_name", "hs_code", "hts_code", "specifications", "how_to_use", "key_ingredients", "ingredients", "it_price", "it_cust_price"] as const;
const readSchema = z.object({
  it_id: z.string(), it_stock_qty: z.string(), ca_id3: z.string(), s2_product_code: z.string(), s2_weight: z.string(), s2_prod_measure: z.string(), brandIdx: z.string(),
  it_name: z.string(), hs_code: z.string(), hts_code: z.string(), specifications: z.string(), how_to_use: z.string(), key_ingredients: z.string(), ingredients: z.string(),
  it_price: z.string(), it_cust_price: z.string(), desc: z.string(), thumb: z.string(),
});

/** 구성상품 1개 읽기 (저장하지 않음) */
export async function read(code: string): Promise<SkItem | Fail> {
  const f = await find(code);
  if (isFail(f)) return f;
  const row = f.rows[0];
  if (f.rows.length !== 1 || !row || !row.id) return { error: f.rows.length > 1 ? "SK_MANY" : "SK_NONE" };
  const o = await runInTab({
    url: "about:blank", args: { id: row.id, code, fields: [...FIELDS] }, schema: readSchema, title: "스타일코리안 상품 읽기",
    job: async (t, A) => {
      await t.goto(`${BASE}/${A.id}/edit`, { waitUntil: "domcontentloaded" });
      const st = await state(t, () => !!document.getElementById("s2_product_code"));
      if (st !== "ok") return fail(st);
      const ok = await until(t, (v: string) => { const c = document.getElementById("s2_product_code") as HTMLInputElement | null, n = document.getElementById("it_name") as HTMLInputElement | null, e = document.querySelector(".tiptap") as (HTMLElement & { editor?: unknown }) | null; return !!(c && c.value === v && n && n.value && e && e.editor); }, A.code);
      if (!ok) return { error: "SK_TIMEOUT" as const };
      await sleep(1500);
      return t.evaluate((fields: string[]) => {
        const v = (k: string) => { const e = document.getElementById(k) as (HTMLInputElement & HTMLButtonElement) | null; return e ? (e.tagName === "BUTTON" ? e.textContent ?? "" : e.value).trim() : ""; };
        const o: Record<string, string> = {};
        fields.forEach((k) => { o[k] = v(k); });
        const ed = (document.querySelector(".tiptap") as unknown as { editor: { getHTML(): string } });
        o.desc = ed.editor.getHTML();
        const im = [...document.querySelectorAll<HTMLImageElement>("main img")].find((i) => !i.closest(".tiptap") && /\/gl\/data\/item\//.test(i.src));
        o.thumb = im ? im.src : "";
        return o as unknown as z.infer<typeof readSchema>; // 값은 서버가 zod 로 다시 검증한다
      }, A.fields);
    },
  });
  if (isFail(o)) return o;
  return { ...o, it_id: o.it_id || row.id, avail: row.avail };
}

const formSchema = z.object({
  sale: z.string().nullable(), show: z.string().nullable(), manual: z.string().nullable(), stock: z.string(), price: z.string(), cust: z.string(), name: z.string(), sku: z.string(), centered: z.string(),
});
const createSchema = z.union([
  z.object({ dry: z.literal(true), descImgs: z.number(), form: formSchema }),
  z.object({ clicked: z.literal(true), form: formSchema }),
]);
export type CreateResult = { dry: true; descImgs: number; form: BundleForm } | { clicked: true; form: BundleForm };

/**
 * 새 상품 폼을 채운다. submit이 true일 때만 "등록"을 한 번 누른다.
 * 백그라운드 탭이라 작업이 끝나면 탭을 닫고, 채운 값 요약(form)을 돌려준다.
 */
export function create(d: BundleDraft, thumb: Buffer, submit: boolean): Promise<CreateResult | Fail> {
  return runInTab({
    url: "about:blank", title: "스타일코리안 번들 입력", schema: createSchema,
    args: { d, thumb: thumb.toString("base64"), submit: submit === true },
    job: async (t, A) => {
      const d = A.d;
      await t.goto(BASE + "/new", { waitUntil: "domcontentloaded" });
      const st = await state(t, () => { const e = document.querySelector(".tiptap") as (HTMLElement & { editor?: unknown }) | null; return !!(document.getElementById("s2_product_code") && e && e.editor); });
      if (st !== "ok") return fail(st);
      await sleep(1500);
      const bad: string[] = [];
      const pick = async (id: string, name: string) => {
        // 사이트가 직전 분류·브랜드를 기억해 채워둔다. 같은 값을 다시 누르면 해제되므로 건너뛴다.
        const cur = () => t.evaluate((i: string) => (document.getElementById(i)?.textContent ?? "").trim(), id);
        if (await cur() === name) return true;
        for (let k = 0; k < 3; k++) {
          if (!await until(t, () => document.querySelectorAll("[role=option]").length === 0, null, 10)) { await t.keyboard.press("Escape"); await sleep(500); }
          await t.locator("#" + id).click();
          const hit = await until(t, (n: string) => { const o = [...document.querySelectorAll<HTMLElement>("[role=option]")].find((x) => (x.textContent ?? "").trim() === n); if (!o) return false; o.scrollIntoView(); o.click(); return true; }, name, 15);
          if (hit) return !!(await until(t, (a: [string, string]) => (document.getElementById(a[0])?.textContent ?? "").trim() === a[1], [id, name] as [string, string], 10));
          await t.keyboard.press("Escape");
        }
        return false;
      };
      if (!await pick("ca_id3", d.category)) bad.push("상품분류");
      if (!await pick("brandIdx", d.brand)) bad.push("브랜드");
      // 라벨에 가장 가까운 스위치 하나를 찾아 원하는 상태로 맞춘다
      const sw = (label: string, on: boolean | null) => t.evaluate((a: [string, boolean | null]) => {
        const [label, on] = a;
        let n: HTMLElement | null = [...document.querySelectorAll<HTMLElement>("main label")].find((x) => (x.textContent ?? "").trim() === label) ?? null, s: HTMLElement | null = null;
        for (let i = 0; i < 4 && n && !s; i++) { n = n.parentElement; const all = n ? n.querySelectorAll<HTMLElement>("[role=switch]") : []; if (all.length === 1) s = all[0] ?? null; else if (all.length > 1) break; }
        if (!s) return null;
        if (on !== null && (s.getAttribute("aria-checked") === "true") !== on) s.click();
        return s.getAttribute("aria-checked");
      }, [label, on] as [string, boolean | null]);
      for (const [l, on] of [["판매", false], ["노출", false], ["재고 수기 관리", true]] as [string, boolean][]) { await sw(l, on); await sleep(400); if (await sw(l, null) !== String(on)) bad.push(l + " 스위치"); }
      for (const [k, v] of Object.entries(d.fields)) {
        if (v === "" || v == null) continue;
        try { await t.locator("#" + k).fill(String(v)); } catch { bad.push(k); }
      }
      await t.evaluate((h: string) => { (document.querySelector(".tiptap") as unknown as { editor: { commands: { setContent(h: string, e: boolean): void } } }).editor.commands.setContent(h, true); }, d.desc);
      await sleep(800);
      const got = await t.evaluate((ks: string[]) => { const o: Record<string, string> = {}; ks.forEach((k) => { o[k] = ((document.getElementById(k) as HTMLInputElement | null) ?? { value: "" }).value; }); o.desc = (document.querySelector(".tiptap") as unknown as { editor: { getHTML(): string } }).editor.getHTML(); return o; }, Object.keys(d.fields));
      for (const [k, v] of Object.entries(d.fields)) if (v !== "" && v != null && got[k] !== String(v)) bad.push(k);
      const cnt = (h: string) => (h.match(/<(img|iframe)/g) || []).length;
      if (cnt(got.desc ?? "") !== cnt(d.desc)) bad.push("상품설명");
      // 상품설명 최상단의 구성품 링크가 에디터에 그대로 들어갔는지 확인 (링크가 빠지면 등록하지 않는다)
      const hrefs = [...(got.desc ?? "").matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
      if (!(d.links || []).every((u: string) => hrefs.includes(u))) bad.push("상품설명 링크");
      // 상품설명을 전부 입력했으면 에디터 전체 선택(Ctrl+A) 후 툴바의 "가운데 정렬"을 누른다
      const center = async () => {
        await t.evaluate(() => { (document.querySelector(".tiptap") as unknown as { editor: { commands: { focus(p: string): void } } }).editor.commands.focus("end"); });
        await t.keyboard.press("Control+A");
        const found = await t.evaluate(() => { document.querySelectorAll("[data-bm-center]").forEach((x) => x.removeAttribute("data-bm-center")); let n: HTMLElement | null = document.querySelector<HTMLElement>(".tiptap"); while (n) { const b: HTMLElement | null = n.querySelector && n.querySelector<HTMLElement>('button[aria-label="가운데 정렬"]'); if (b) { b.setAttribute("data-bm-center", "1"); return true; } n = n.parentElement; } return false; });
        if (!found) return { ok: false, info: "가운데 정렬 버튼 없음" };
        await t.locator("[data-bm-center]").click();
        await sleep(500);
        return t.evaluate(() => { const bl = (document.querySelector(".tiptap") as unknown as { editor: { getJSON(): { content: { type: string; attrs?: { textAlign?: string } }[] } } }).editor.getJSON().content.filter((n) => ["paragraph", "heading"].includes(n.type)), c = bl.filter((n) => n.attrs && n.attrs.textAlign === "center").length; return { ok: bl.length > 0 && c === bl.length, info: `${c}/${bl.length}개 정렬됨` }; });
      };
      let ce = await center();
      if (!ce.ok) { await sleep(800); ce = await center(); } // 한 번 더: 선택이 풀린 경우를 대비
      if (!ce.ok) bad.push("상품설명 가운데 정렬(" + ce.info + ")");
      // 번들 썸네일: 이미지 영역의 "여러 장 추가" 입력에 올리고 미리보기를 확인
      const imgCount = () => t.evaluate(() => [...document.querySelectorAll<HTMLImageElement>("main img")].filter((i) => !i.closest(".tiptap")).length);
      if (await imgCount() !== 0) bad.push("이미지 영역이 비어 있지 않음");
      else {
        const h = await t.evaluate(() => { const x = [...document.querySelectorAll<HTMLInputElement>("main input[type=file]")].find((x) => x.multiple && x.closest('[class*="space-y-2"]')); if (x) x.setAttribute("data-bm-thumb", "1"); return !!x; });
        if (h) await t.locator("[data-bm-thumb]").setInputFiles([{ name: "bundle-" + d.fields.s2_product_code.replace(/[^\w-]/g, "_") + ".webp", mimeType: "image/webp", buffer: Buffer.from(A.thumb, "base64") }]); // Aside는 배열로 받는다
        const ok = h && await until(t, () => { const m = [...document.querySelectorAll<HTMLImageElement>("main img")].filter((i) => !i.closest(".tiptap")); const m0 = m[0]; return m.length === 1 && !!m0 && m0.complete && m0.naturalWidth > 0; }, null, 80);
        if (!ok) bad.push("번들 썸네일");
      }
      if (bad.length) return { error: "SK_FILL" as const, detail: [...new Set(bad)].join(", ") };
      // 등록 직전 화면의 실제 상태를 다시 읽어 함께 돌려준다: 판매 OFF·노출 OFF·수기재고 ON·재고 = 적정재고
      const form = { sale: await sw("판매", null), show: await sw("노출", null), manual: await sw("재고 수기 관리", null), stock: got.it_stock_qty ?? "", price: got.it_price ?? "", cust: got.it_cust_price ?? "", name: got.it_name ?? "", sku: got.s2_product_code ?? "", centered: ce.info };
      if (form.sale !== "false" || form.show !== "false" || form.manual !== "true") return { error: "SK_FILL" as const, detail: "판매·노출·수기재고 상태" };
      if (!d.partial && (!form.price || form.price !== form.cust)) return { error: "SK_FILL" as const, detail: "할인율 0%(판매가=시중가)" }; // 구성품 누락(partial)이면 가격을 비워 두므로 건너뛴다
      if (A.submit !== true) return { dry: true as const, descImgs: cnt(got.desc ?? ""), form };
      const hit = await t.evaluate(() => { const b = [...document.querySelectorAll<HTMLButtonElement>("main button")].filter((x) => (x.textContent ?? "").trim() === "등록"); const b0 = b[0]; if (b.length !== 1 || !b0 || b0.disabled) return false; b0.click(); return true; });
      if (!hit) return { error: "SK_FILL" as const, detail: "등록 버튼" };
      await until(t, () => !/\/admin\/products\/new/.test(location.pathname), null, 150);
      return { clicked: true as const, form };
    },
  });
}

// ── 스타일코리안 어드민 상품 목록에서 "수기관리 Y"인 상품을 전부 읽는다 (읽기 전용) ──
// onSale: 'true'(판매중 Y) | 'false'(판매중 N) | 'all'(둘 다). 100개씩 페이지를 넘기며 SKU·이름·판매가·시중가·수기재고를 모은다.
// Aside 한 번 실행 제한(120초) 때문에 페이지를 PER장씩 나눠 읽는다.
const PER = 8;
const listRowSchema = z.object({ sku: z.string(), name: z.string(), price: z.number().nullable(), msrp: z.number().nullable(), stock: z.number().nullable(), id: z.string().nullable() });
const listSchema = z.object({ total: z.number().nullable(), rows: z.array(listRowSchema) });
type ListArgs = { onSale: string; q: string | null; field: string | null; from: number; to: number };

/** 상품 목록 표의 행을 읽는다 (페이지 안에서 실행 — 바깥 변수를 쓰지 않는다) */
function listRows() {
  const won = (s: string) => { const m = /₩\s*([\d,]+)/g, a: number[] = []; let x: RegExpExecArray | null; while ((x = m.exec(s))) a.push(Number((x[1] ?? "").replace(/,/g, ""))); return a; };
  return [...document.querySelectorAll("table tbody tr")].map((r) => {
    const sku = [...r.querySelectorAll("button")].map((b) => (b.textContent ?? "").trim()).find((x) => /^[A-Za-z0-9][A-Za-z0-9_.-]{2,}$/.test(x) && !/^\d+$/.test(x));
    const cells = [...r.querySelectorAll("td")].map((c) => c.innerText.replace(/\s+/g, " ").trim()), pr = cells.map(won).find((a) => a.length >= 1) || [], st = cells.map((c) => /^([\d,]+)\s*\/\s*([\d,]+)$/.exec(c)).find(Boolean);
    const a = [...r.querySelectorAll("a")].find((x) => /\/admin\/products\/\d+\/edit/.test(x.getAttribute("href") || ""));
    const href = a ? a.getAttribute("href") : null;
    return sku ? { sku, name: (cells[1] || "").replace(sku, "").replace(/(\s+TD)?\s+\d{9,}\s*$/, "").trim(), price: pr[0] ?? null, msrp: pr[1] ?? null, stock: st ? Number((st[2] ?? "").replace(/,/g, "")) : null, id: href ? ((href.match(/\d+/) ?? [])[0] ?? null) : null } : null;
  }).filter((x): x is NonNullable<typeof x> => x !== null);
}

function listPages(o: ListArgs) {
  return runInTab({
    url: "about:blank", args: o, schema: listSchema, title: "스타일코리안 상품 목록", helpers: { rows: listRows },
    job: async (t, A, H) => {
      const qs = (p: number) => `?limit=100&isManualStock=true&isOnSale=${A.onSale}` + (A.q ? `&q=${encodeURIComponent(A.q)}` + (A.field ? `&searchField=${A.field}` : "") : "") + (p > 1 ? `&page=${p}` : "");
      const parse = () => t.evaluate(H.rows);
      const load = async (p: number) => {
        for (let k = 0; k < 2; k++) {
          await t.goto(BASE + qs(p), { waitUntil: "domcontentloaded" });
          const st = await state(t, () => /상품 목록\s*\(\s*[\d,]+\s*건/.test(document.body.innerText));
          if (st === "login") return { error: "SK_LOGIN_REQUIRED" as const };
          let prev = "", same = 0;
          for (let i = 0; i < 40 && same < 3; i++) { const s = await t.evaluate(() => ((document.querySelector("main") as HTMLElement | null) || { innerText: "" }).innerText); same = s === prev ? same + 1 : 0; prev = s; await sleep(250); }
          const total = await t.evaluate(() => { const m = /상품 목록\s*\(\s*([\d,]+)\s*건/.exec(document.body.innerText); return m ? Number((m[1] ?? "").replace(/,/g, "")) : null; });
          if (total != null && same >= 3) return { total, rows: await parse() };
        }
        return { error: "SK_TIMEOUT" as const };
      };
      const out: { rows: z.infer<typeof listRowSchema>[]; total: number | null } = { rows: [], total: null };
      let to = A.to;
      for (let p = A.from; p <= to; p++) {
        const r = await load(p);
        if ("error" in r) return r;
        out.total = r.total; out.rows.push(...r.rows);
        if (p === A.from && to > Math.ceil(r.total / 100)) to = Math.max(A.from, Math.ceil(r.total / 100));
      }
      return out;
    },
  });
}

export async function listManual(onSale: string, progress: ((done: number, total: number) => void) | null, q: string | null, field: string | null): Promise<{ rows: SetJobRow[]; total: number | null } | Fail> {
  const first = await listPages({ onSale, q, field, from: 1, to: 1 });
  if (isFail(first)) return first;
  const pages = Math.max(1, Math.ceil((first.total ?? 0) / 100));
  const all = new Map(first.rows.map((r) => [r.sku, r]));
  progress?.(1, pages);
  for (let p = 2; p <= pages; p += PER) {
    const to = Math.min(pages, p + PER - 1);
    const r = await listPages({ onSale, q, field, from: p, to });
    if (isFail(r)) return r;
    r.rows.forEach((x) => all.set(x.sku, x));
    progress?.(to, pages);
  }
  return { rows: [...all.values()], total: first.total };
}

const brandsSchema = z.object({ rows: z.array(z.string()) });
/** 스타일코리안의 브랜드 목록 (상품 등록 화면의 브랜드 선택 목록과 같다). 읽기 전용. */
export async function brands(): Promise<{ rows: string[] } | Fail> {
  return runInTab({
    url: "about:blank", args: null, schema: brandsSchema, title: "스타일코리안 브랜드 목록",
    job: async (t) => {
      await t.goto(BASE + "/new", { waitUntil: "domcontentloaded" });
      const st = await state(t, () => !!document.getElementById("brandIdx"));
      if (st !== "ok") return fail(st);
      await sleep(1500); await t.locator("#brandIdx").click(); await sleep(1200);
      const names = await t.evaluate(() => [...document.querySelectorAll("[role=option]")].map((o) => (o.textContent ?? "").trim()).filter(Boolean));
      await t.keyboard.press("Escape");
      return names.length ? { rows: [...new Set(names)].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })) } : { error: "SK_TIMEOUT" as const };
    },
  });
}

const priceSchema = z.object({ before: z.string(), after: z.string() });
/** 프로모션가(판매가)를 스타일코리안 상품 수정 화면에 "입력만" 해 본다. 저장 버튼은 절대 누르지 않고, 백그라운드 탭은 닫는다(저장되지 않음). */
export async function fillPrice(code: string, price: string | null): Promise<{ id: string; before: string; after: string; saved: false } | Fail> {
  const n = Math.round(Number(price));
  if (!(n > 0 && n < 100000000)) return { error: "NOT_FOUND" };
  const f = await find(code);
  if (isFail(f)) return f;
  const row = f.rows[0];
  if (f.rows.length !== 1 || !row || !row.id) return { error: f.rows.length > 1 ? "SK_MANY" : "SK_NONE" };
  const r = await runInTab({
    url: "about:blank", args: { id: row.id, code, n }, schema: priceSchema, title: "스타일코리안 판매가 입력(저장 안 함)",
    job: async (t, A) => {
      await t.goto(`${BASE}/${A.id}/edit`, { waitUntil: "domcontentloaded" });
      const st = await state(t, () => !!document.getElementById("s2_product_code"));
      if (st !== "ok") return fail(st);
      const ok = await until(t, (v: string) => { const c = document.getElementById("s2_product_code") as HTMLInputElement | null, p = document.getElementById("it_price"); return !!(c && c.value === v && p); }, A.code);
      if (!ok) return { error: "SK_TIMEOUT" as const };
      await sleep(1500);
      const before = await t.evaluate(() => (document.getElementById("it_price") as HTMLInputElement).value);
      await t.locator("#it_price").fill(String(A.n)); await sleep(500);
      const after = await t.evaluate(() => (document.getElementById("it_price") as HTMLInputElement).value);
      if (after !== String(A.n)) return { error: "SK_FILL" as const, detail: "판매가" };
      return { before, after };
    },
  });
  if (isFail(r)) return r;
  return { id: row.id, before: r.before, after: r.after, saved: false };
}
