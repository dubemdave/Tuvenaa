import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminNotice, AdminPager } from "@/components/admin-display";
import { requireAdministrator } from "@/lib/account/session";
import { adminDate, adminPageSize, type AdminSearchParams } from "@/lib/admin-display";
import { paymentStatusLabels } from "@/lib/payments/model";
import { paymentHistoryMode, paymentTable } from "@/lib/payments/server";

export const metadata: Metadata = { title: "Payments" };

export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const [{ supabase }, { page: requested }] = await Promise.all([requireAdministrator(), searchParams]);
  const page = typeof requested === "string" && /^[1-9]\d{0,5}$/.test(requested) ? Number(requested) : 1;
  const offset = (page - 1) * adminPageSize;
  const mode = paymentHistoryMode();
  const { data, count, error } = await supabase.from(paymentTable(mode))
    .select("reference,user_id,customer_email,amount_kobo,currency,status,created_at,updated_at,verified_at", { count: "exact" })
    .order("created_at", { ascending: false }).order("reference", { ascending: false })
    .range(offset, offset + adminPageSize - 1);
  const money = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 });
  return (
    <>
      <AdminHeading title="Payments" description={mode === "test" ? "Track Paystack test transactions for the one-time Premium membership." : "Track Paystack transactions for the one-time Premium membership."} />
      {error ? <AdminNotice error>Payment records are temporarily unavailable. Check the payment schema and try again.</AdminNotice> :
        data?.length ? (
          <section className="admin-panel p-4 sm:p-6" aria-label="Membership transactions">
            <ul className="divide-y divide-white/10">
              {data.map((payment) => <li key={payment.reference} className="grid gap-4 py-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <Link className="break-all font-medium text-violet-300 underline-offset-4 hover:underline" href={`/admin/customers/${payment.user_id}`}>{payment.customer_email}</Link>
                  <p className="mt-1 break-all text-xs text-slate-300">Reference <code>{payment.reference}</code></p>
                </div>
                <div>
                  <p className="font-semibold">{money.format(payment.amount_kobo / 100)}</p>
                  <p className={payment.status === "successful" ? "text-sm text-emerald-300" : "text-sm text-slate-300"}>{paymentStatusLabels[payment.status]}</p>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-sm text-slate-300">
                  <dt>Started</dt><dd>{adminDate(payment.created_at, true)}</dd>
                  <dt>Updated</dt><dd>{adminDate(payment.updated_at, true)}</dd>
                  <dt>Verified</dt><dd>{adminDate(payment.verified_at, true)}</dd>
                </dl>
              </li>)}
            </ul>
          </section>
        ) : <AdminNotice>No payments on this page.</AdminNotice>}
      {!error && <AdminPager page={page} total={count ?? 0} path="/admin/payments" label="Payments pagination" />}
    </>
  );
}
