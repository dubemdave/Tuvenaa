import type { Metadata } from "next";
import Link from "next/link";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { checkoutPath, checkoutReturnPath, paymentStatusLabels, readPaymentReference, type PaymentStatus } from "@/lib/payments/model";
import { paymentHistoryMode, paymentSettings, reconcilePayment } from "@/lib/payments/server";

export const metadata: Metadata = { title: "Payment status" };

const messages: Record<PaymentStatus, string> = {
  pending: "The checkout is still being prepared. Check the status in a moment.",
  successful: "Your Premium payment was verified. You can now open eligible Premium activities when your membership is active.",
  failed: "Paystack reported that this payment failed. You can start another checkout.",
  cancelled: "Checkout was cancelled. You can resume the same checkout if you want to continue.",
  verification_pending: "We are waiting for Paystack to verify this payment. Check its status before attempting another payment.",
};

export default async function CheckoutReturnPage({ searchParams }: {
  searchParams: Promise<{ reference?: string | string[]; trxref?: string | string[]; cancelled?: string | string[] }>;
}) {
  const [{ supabase, user }, params] = await Promise.all([requireAccount(), searchParams]);
  const settings = paymentSettings();
  const reference = settings ? readPaymentReference(params, settings.referencePattern) : null;
  const payment = reference && settings
    ? await supabase.from(settings.table).select("*").eq("reference", reference).eq("user_id", user.id).maybeSingle()
    : null;
  const status = settings && payment?.data && !payment.error
    ? (await reconcilePayment(settings, payment.data, params.cancelled === "1")).status
    : null;

  return (
    <>
      <PortalHeading title={paymentHistoryMode() === "live" ? "Your payment." : "Your test payment."}>Review your payment status and Premium access.</PortalHeading>
      <section className="portal-panel portal-payment-card" aria-labelledby="payment-outcome">
        <h2 id="payment-outcome" className="text-2xl font-semibold">{status ? paymentStatusLabels[status] : "Status unavailable"}</h2>
        <p className="mt-3 text-slate-300">{status ? messages[status] : "We could not check this payment. Return to checkout to see your options."}</p>
        {payment?.data && <p className="mt-4 break-all text-sm text-slate-400">Reference <code>{payment.data.reference}</code></p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {status === "successful" && <Link className="button button-primary" href="/dashboard/activities">Explore activities</Link>}
          {reference && (status === "verification_pending" || status === "pending" || status === "cancelled") &&
            <a className="button button-outline" href={checkoutReturnPath(reference)}>Check status again</a>}
          {status !== "successful" && <Link className="button button-outline" href={checkoutPath}>{status === "cancelled" ? "Return to checkout to resume" : "Return to checkout"}</Link>}
        </div>
      </section>
      <TunePointsNotice />
    </>
  );
}
