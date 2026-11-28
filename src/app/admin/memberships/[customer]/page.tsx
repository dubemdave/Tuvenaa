import type { Metadata } from "next";
import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import type { AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Manage Membership" };

export default async function ManageMembershipPage({ params, searchParams }: {
  params: Promise<{ customer: string }>; searchParams: Promise<AdminSearchParams>;
}) {
  return <AdminCustomerDetail id={(await params).customer} params={await searchParams} membershipView />;
}
