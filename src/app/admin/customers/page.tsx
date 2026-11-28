import type { Metadata } from "next";
import { AdminCustomerDirectory } from "@/components/admin-customers";
import { AdminHeading } from "@/components/admin-display";
import type { AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Customers" };

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  return (
    <>
      <AdminHeading title="Customers" description="Find registered customers and review their account and activity records." />
      <AdminCustomerDirectory params={await searchParams} />
    </>
  );
}
