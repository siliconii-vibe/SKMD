import type { Metadata } from "next";
import { CmsPage } from "@/components/cms/cms-page";

export const metadata: Metadata = { title: "CMS 번들 생성" };
export default function Page() {
  return <CmsPage />;
}
