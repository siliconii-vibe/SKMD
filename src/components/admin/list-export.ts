import { savedColOrder, type Col } from "@/components/ui/data-table";
import type { ProductRow } from "@/shared/types";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 어드민 번들생성 목록을 현재 열 순서대로 엑셀(.xlsx)로 내려받는다. xlsx 는 누를 때 불러온다. */
export async function exportProductList(rows: ProductRow[], cols: Col<ProductRow>[], storageKey: string): Promise<void> {
  const by = new Map(cols.map((c) => [c.key, c] as const));
  const order = savedColOrder(storageKey, cols.map((c) => c.key)).map((k) => by.get(k)).filter((c): c is Col<ProductRow> => !!c);
  const XLSX = await import("xlsx");
  const body = rows.map((r) => order.map((c) => {
    const raw = (r as Record<string, unknown>)[c.key];
    return c.num && raw !== "" && raw != null && Number.isFinite(Number(raw)) ? Number(raw) : (raw ?? "");
  }));
  const ws = XLSX.utils.aoa_to_sheet([order.map((c) => c.label), ...body]);
  ws["!cols"] = order.map((c) => ({ wch: c.key === "prod_nm" ? 48 : c.key === "prod_cd" ? 18 : 14 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "번들상품");
  const d = new Date();
  XLSX.writeFile(wb, `어드민_번들상품_${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}.xlsx`);
}
