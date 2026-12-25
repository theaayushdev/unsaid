import type { Metadata } from "next";
import AdminPanel, { AdminLogin } from "@/components/Admin";
import { isAdmin } from "@/lib/security";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      {(await isAdmin()) ? <AdminPanel /> : <AdminLogin />}
    </main>
  );
}
