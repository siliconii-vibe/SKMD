import type { Metadata } from "next";
import { BoardPage } from "@/components/board/board-page";

export const metadata: Metadata = { title: "번들 현황판" };
export default function Page() {
  return <BoardPage />;
}
