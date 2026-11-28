import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, Gem, ShieldCheck } from "lucide-react";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { serviceFeeDisclosure } from "@/lib/activities";
import { checkoutPath, checkoutReturnPath, paymentStatusLabels } from "@/lib/payments/model";
import { canStartCheckout, paymentHistoryMode, paymentSettings } from "@/lib/payments/server";
import { membership } from "@/lib/site-content";

export const metadata: Metadata = { title: "Premium checkout" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const [{ access, supabase, user }, { notice }] = await Promise.all([requireAccount(), searchParams]);
  const eligible = access.role === "customer" && access.membership === "free" && !access.membership_suspended_at;
  const settings = paymentSettings();
  const test = paymentHistoryMode() === "test";
  const enabled = Boolean(eligible && settings && await canStartCheckout(settings));
  const latest = settings ? await supabase.from(settings.table).select("reference,status,checkout_url")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle() : null;
  const recentPayment = latest?.data;
  const resume = recentPayment && recentPayment.status !== "failed" && recentPayment.checkout_url;
  return (
    <>
      <Link className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white" href="/dashboard/membership"><ArrowLeft size={16} aria-hidden="true" /> Back to membership</Link>
      <PortalHeading title="Make more of Tuvenaa.">Unlock eligible Premium activities with a single membership payment.</PortalHeading>
      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <section className="portal-panel portal-payment-card portal-payment-summary" aria-labelledby="premium-checkout-heading">
          <span className="category-icon violet"><Gem size={22} aria-hidden="true" /></span>
          {test && <p className="mt-5 text-xs font-semibold tracking-widest text-emerald-300 uppercase">Test environment</p>}
          <h2 className="mt-2 text-2xl font-semibold text-white" id="premium-checkout-heading">Tuvenaa Premium</h2>
          <p className="mt-4"><strong className="text-4xl text-white sm:text-5xl">{membership.formattedPrice}</strong> <span className="text-sm text-slate-300">one-time fee</span></p>
          <ul className="mt-6 grid gap-3 text-sm text-slate-200">
            {membership.benefits.map((benefit) => <li className="flex gap-2.5" key={benefit}><Check className="shrink-0 text-emerald-300" size={17} aria-hidden="true" />{benefit}</li>)}
          </ul>
        </section>
        <section className="portal-panel portal-payment-card" aria-labelledby="payment-heading">
          <ShieldCheck className="text-emerald-300" size={24} aria-hidden="true" />
          <h2 id="payment-heading" className="mt-4 text-xl font-semibold text-white">{test ? "Paystack test checkout" : "Paystack checkout"}</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{test ? "Use Paystack’s hosted page with test payment details. No real money is collected. Verified payments unlock Premium in this test environment." : "Paystack processes your one-time Premium payment. Access is granted after verification."}</p>
          <p className="mt-4 border-t border-white/10 pt-4 text-sm leading-relaxed text-slate-300">{serviceFeeDisclosure} <Link className="text-violet-300 underline underline-offset-4" href="/dashboard/activities">View service fees</Link></p>
          {notice === "unavailable" && <p role="status" className="mt-4 text-sm text-amber-200">Checkout could not start. Try again shortly or contact support.</p>}
          {enabled ? (
            <form action={`${checkoutPath}/start`} method="post" className="mt-6">
              <button className="button button-primary w-full" type="submit">{resume ? "Resume Paystack checkout" : "Continue to Paystack"} <ArrowUpRight size={16} aria-hidden="true" /></button>
            </form>
          ) : <p className="mt-5 text-sm text-slate-300">{eligible ? "Checkout is currently unavailable." : "Checkout is unavailable for this account."}</p>}
          {recentPayment && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-300">
              <span>Latest payment · {paymentStatusLabels[recentPayment.status]}</span>
              <a className="text-violet-300 underline underline-offset-4" href={checkoutReturnPath(recentPayment.reference)}>Check status</a>
            </div>
          )}
        </section>
      </div>
      <TunePointsNotice />
    </>
  );
}
