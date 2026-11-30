import Link from "next/link";
import { notFound } from "next/navigation";
import { CompletionHistory, PointsHistory } from "@/components/activity-history";
import { AdminHeading, AdminNotice, AdminPager } from "@/components/admin-display";
import { AdminManualTransferControl } from "@/components/admin-manual-transfer-control";
import { manualTransferForAdministrator } from "@/lib/payments/manual-transfer";
import { AdminMembershipControl } from "@/components/admin-membership-control";
import { membershipLabel } from "@/components/portal-content";
import { requireAdministrator } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";
import { accountStatusLabels, adminDate, type AdminSearchParams } from "@/lib/admin-display";
import { isUuid } from "@/lib/activity-workflow";

export async function AdminCustomerDetail({ id, params, membershipView = false }: {
  id: string; params: AdminSearchParams; membershipView?: boolean;
}) {
  const { supabase } = await requireAdministrator();
  if (!isUuid(id)) notFound();
  const page = Math.min(readActivityPage(params.page), 10000);
  const section = membershipView ? "/admin/memberships" : "/admin/customers";
  const result = await supabase.rpc("get_admin_customer", { p_customer: id, p_page: page });
  if (result.error) return <AdminNotice error>The customer details could not be loaded.</AdminNotice>;
  if (!result.data) notFound();
  const { customer, completions, points, membership_history } = result.data;
  const suspended = Boolean(customer.membership_suspended_at);
  const canConfirmTransfer = membershipView && customer.membership === "free" && customer.account_status === "verified" && await manualTransferForAdministrator(supabase);
  const total = membershipView ? result.data.membership_total : Math.max(result.data.completion_total, result.data.points_total, result.data.membership_total);
  return (
    <>
      <Link className="admin-back-link" href={section}>Back to {membershipView ? "memberships" : "customers"}</Link>
      <AdminHeading title={customer.full_name} description={membershipView ? "Manage access to an existing Premium membership." : "Customer account and activity records."}
        action={<Link className="button button-outline" href={membershipView ? `/admin/customers/${id}` : `/admin/memberships/${id}`}>
          {membershipView ? "View customer profile" : "Manage membership"}
        </Link>} />
      <div className="admin-two-columns">
        <section className="admin-panel" aria-labelledby="customer-account">
          <h2 id="customer-account">Account details</h2>
          <dl className="admin-details">
            <div><dt>Username</dt><dd>@{customer.username}</dd></div>
            <div><dt>Email</dt><dd>{customer.email ?? "Not recorded"}</dd></div>
            {!membershipView && <div><dt>Phone</dt><dd>{customer.phone}</dd></div>}
            <div><dt>Account status</dt><dd>{accountStatusLabels[customer.account_status]}</dd></div>
            <div><dt>Registered</dt><dd>{adminDate(customer.created_at, true)}</dd></div>
          </dl>
        </section>
        <section className="admin-panel" aria-labelledby="customer-membership">
          <h2 id="customer-membership">Membership</h2>
          <dl className="admin-details">
            <div><dt>Membership status</dt><dd>{membershipLabel(customer.membership, suspended)}</dd></div>
            <div><dt>Activation date</dt><dd>{adminDate(customer.membership_activated_at, true)}</dd></div>
            {suspended && <div><dt>Access suspended</dt><dd>{adminDate(customer.membership_suspended_at, true)}</dd></div>}
            {!membershipView && <>
              <div><dt>TunePoints balance</dt><dd>{customer.tune_points.toLocaleString("en-NG")} TP</dd></div>
              <div><dt>Completed activities</dt><dd>{customer.completed_activities.toLocaleString("en-NG")}</dd></div>
            </>}
          </dl>
          {membershipView && (customer.membership === "premium"
            ? <AdminMembershipControl customerId={id} suspended={suspended} />
            : canConfirmTransfer ? <AdminManualTransferControl customerId={id} />
            : <p className="admin-muted">This account has Free membership. Test checkout activity appears under Payments.</p>)}
        </section>
      </div>
      {!membershipView && <div className="admin-two-columns">
        <section className="admin-panel" aria-labelledby="customer-completions">
          <h2 id="customer-completions">Activity completion history</h2><CompletionHistory entries={completions} />
        </section>
        <section className="admin-panel" aria-labelledby="customer-points">
          <h2 id="customer-points">Virtual TunePoints transactions</h2><PointsHistory entries={points} />
        </section>
      </div>}
      <section id="membership-history" className="admin-panel" aria-labelledby="customer-membership-history">
        <h2 id="customer-membership-history">Membership history</h2>
        {membership_history.length ? (
          <ul className="admin-feed">{membership_history.map((event) => (
            <li key={event.id}><div><strong>Premium access {event.action}</strong><p>{event.reason}</p>
              <p>{event.actor_name ?? "Administrator profile unavailable"} · {adminDate(event.created_at, true)}</p></div></li>
          ))}</ul>
        ) : <p className="admin-muted">No membership access changes recorded on this page.</p>}
      </section>
      <AdminPager page={page} total={total} path={`${section}/${id}`} label="Customer history pagination" />
    </>
  );
}
