import type { Metadata } from "next";
import { PortalShell } from "@/components/portal-shell";
import { requireAccount } from "@/lib/account/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { access } = await requireAccount();
  return <PortalShell role={access.role}>{children}</PortalShell>;
}
