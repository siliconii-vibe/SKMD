import type { Metadata } from "next";
import { MarginPage } from "@/components/margin/margin-page";

export const metadata: Metadata = { title: "번들 마진계산기" };
export default function Page() {
  return <MarginPage />;
}
