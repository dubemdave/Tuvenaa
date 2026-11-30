import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ManualTransferPayment } from "@/components/manual-transfer-payment";
import { requireAccount } from "@/lib/account/session";
import { checkoutPath } from "@/lib/payments/model";
import { manualTransferForCustomer } from "@/lib/payments/manual-transfer";

export const metadata: Metadata = { title: "Manual bank transfer" };

export default async function ManualTransferPage() {
  const { access, supabase } = await requireAccount();
  const details = await manualTransferForCustomer(supabase, access);

  return (
    <>
      <Link className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white" href={checkoutPath}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to checkout
      </Link>
      {details ? <ManualTransferPayment details={details} /> : (
        <section className="portal-panel mt-5 p-5">
          <h1 className="text-xl font-semibold">Manual bank transfer unavailable</h1>
          <p className="mt-3 text-sm text-slate-300">Check your membership and any existing payment status before attempting another payment, or contact support.</p>
        </section>
      )}
    </>
  );
}
