import type { Metadata } from "next";
import { AdminNavigation } from "@/components/admin-navigation";
import { requireAdministrator } from "@/lib/account/session";
import "@/components/portal.css";
import "./admin.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdministrator();
  return (
    <div className="admin-workspace">
      <AdminNavigation />
      <main id="main" className="admin-main" tabIndex={-1}>{children}</main>
    </div>
  );
}
