import type { Metadata } from "next";
import { DetailPage } from "@/components/admin/detail-page";

export async function generateMetadata({ params }: { params: Promise<{ prodCd: string }> }): Promise<Metadata> {
  const { prodCd } = await params;
  return { title: `${decodeURIComponent(prodCd)} · 상품 상세` };
}

export default async function Page({ params }: { params: Promise<{ prodCd: string }> }) {
  const { prodCd } = await params;
  return <DetailPage cd={decodeURIComponent(prodCd)} />;
}
