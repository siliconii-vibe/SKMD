import type { Metadata } from "next";
import { OneclickPage } from "@/components/oneclick/oneclick-page";

export const metadata: Metadata = { title: "원클릭 번들만들기" };
export default function Page() {
  return <OneclickPage />;
}
