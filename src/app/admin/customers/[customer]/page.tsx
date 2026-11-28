import type { Metadata } from "next";
import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import type { AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Customer Profile" };

export default async function AdminCustomerPage({ params, searchParams }: {
  params: Promise<{ customer: string }>; searchParams: Promise<AdminSearchParams>;
}) {
  return <AdminCustomerDetail id={(await params).customer} params={await searchParams} />;
}
