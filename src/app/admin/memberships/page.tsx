import type { Metadata } from "next";
import { AdminCustomerDirectory } from "@/components/admin-customers";
import { AdminHeading } from "@/components/admin-display";
import type { AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Memberships" };

export default async function AdminMembershipsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  return (
    <>
      <AdminHeading title="Memberships" description="Review membership status, activation dates and recorded access changes." />
      <AdminCustomerDirectory params={await searchParams} membershipView />
    </>
  );
}
