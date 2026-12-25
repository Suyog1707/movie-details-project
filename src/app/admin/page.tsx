import type { Metadata } from "next";
import { AdminTitles } from "@/features/admin/admin-titles";

export const metadata: Metadata = { title: "Manage titles", robots: { index: false } };

export default function AdminPage() {
  return <AdminTitles />;
}
