import { calcRow, brandPctOf, promoOf, type CalcCtx, type Col } from "./margin-calc";
import type { Entry } from "./margin-types";

// 표의 값 (화면 칸 · 복사 · 엑셀이 모두 이 값을 쓴다). 입력칸·버튼 안의 값도 포함한다.
export type CellVal = string | number | null;

export function cellValue(id: string, entry: Entry | undefined, code: string, ctx: CalcCtx): CellVal {
  if (!entry || entry.status !== "ok") {
    if (id === "sku") return code;
    return id === "name" && entry?.status === "error" ? entry.message : null;
  }
  const d = entry.row, c = calcRow(ctx, d);
  switch (id) {
    case "sku": return d.sku; case "name": return d.name; case "deal": return ctx.deal[d.sku] ? "타임딜" : "";
    case "msrp": return d.msrp; case "price": return promoOf(ctx, d); case "brand": return ctx.useBrand ? brandPctOf(ctx, d.sku) : null;
    case "coupon": return c.coupon; case "cost": return d.cost ?? null; case "margin": return c.margin; case "disc": return c.disc;
    case "ideal": return d.ideal ?? null; default: return null;
  }
}

export function fmtCell(id: string, v: CellVal): string {
  if (v == null || v === "") return "";
  if (typeof v === "number") {
    if (id === "margin" || id === "disc") return (v * 100).toFixed(1) + "%";
    if (id === "brand") return v + "%";
    return String(Math.round(v * 100) / 100);
  }
  return v;
}

const tsvEsc = (s: string) => (/[\t\n\r"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
const htmlEsc = (s: string) => s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
export const toClip = (rows: string[][]) => ({
  text: rows.map((r) => r.map(tsvEsc).join("\t")).join("\r\n"),
  html: "<table>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + htmlEsc(c) + "</td>").join("") + "</tr>").join("") + "</table>",
});

/** 모든 페이지의 행, 현재 열 순서 */
export function fullTable(cols: Col[], codes: string[], data: Record<string, Entry>, ctx: CalcCtx) {
  return { head: cols.map((c) => c.label), rows: codes.map((cd) => cols.map((c) => cellValue(c.id, data[cd], cd, ctx))) };
}

/** 표에서 드래그로 고른 칸 → 행·열이 나뉘는 복사 내용 (펼침 버튼·툴팁 제외). 고른 게 없으면 null */
export function selectionClip(wrap: HTMLElement, data: Record<string, Entry>, ctx: CalcCtx) {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const out: string[][] = [];
  wrap.querySelectorAll<HTMLElement>("thead tr, tbody tr[data-sku]").forEach((tr) => {
    const cd = tr.dataset["sku"] ?? "";
    const row = [...tr.querySelectorAll<HTMLElement>("[data-col]")].filter((c) => sel.containsNode(c, true)).map((c) => {
      const id = c.dataset["col"] ?? "";
      return c.tagName === "TH" ? (c.dataset["label"] ?? "") : fmtCell(id, cellValue(id, data[cd], cd, ctx));
    });
    if (row.length) out.push(row);
  });
  return out.length ? toClip(out) : null;
}

/** 클립보드에 탭 구분 + html 두 형식으로. 'rich' 면 두 형식, 'text' 면 글자만 복사됨 */
export async function copyTable(head: string[], body: string[][]): Promise<"rich" | "text"> {
  const c = toClip([head, ...body]);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([c.text], { type: "text/plain" }), "text/html": new Blob([c.html], { type: "text/html" }) })]);
    return "rich";
  } catch {
    await navigator.clipboard.writeText(c.text);
    return "text";
  }
}

const pad2 = (n: number) => String(n).padStart(2, "0");
/** 엑셀 내려받기: 숫자는 숫자로, 마진·할인율은 0.0%, 가격류는 #,##0. xlsx 는 누를 때 불러온다. */
export async function downloadXlsx(cols: Col[], head: string[], rows: CellVal[][]): Promise<void> {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows.map((r) => r.map((v) => (v == null ? "" : v)))]);
  cols.forEach((c, ci) => {
    const fmt = c.id === "margin" || c.id === "disc" ? "0.0%" : (["msrp", "price", "coupon", "cost", "ideal"] as string[]).includes(c.id) ? "#,##0" : null;
    if (!fmt) return;
    for (let ri = 1; ri <= rows.length; ri++) {
      const cell: import("xlsx").CellObject | undefined = ws[XLSX.utils.encode_cell({ r: ri, c: ci })];
      if (cell && cell.t === "n") cell.z = fmt;
    }
  });
  ws["!cols"] = cols.map((c) => ({ wch: c.id === "name" ? 48 : c.id === "sku" ? 18 : 13 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "번들마진");
  const d = new Date();
  XLSX.writeFile(wb, `번들마진_${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}.xlsx`);
}
