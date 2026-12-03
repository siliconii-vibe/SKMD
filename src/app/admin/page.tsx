import type { Metadata } from "next";
import { AdminList } from "@/components/admin/admin-list";

export const metadata: Metadata = { title: "어드민 번들생성" };
export default function Page() {
  return <AdminList />;
}
