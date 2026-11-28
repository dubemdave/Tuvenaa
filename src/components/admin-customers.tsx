import Link from "next/link";
import { AdminNotice, AdminPager } from "@/components/admin-display";
import { membershipLabel } from "@/components/portal-content";
import { accountStatusLabels, adminDate, chooseFilter, filterText, type AdminSearchParams } from "@/lib/admin-display";
import { requireAdministrator } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";
import type { AdministratorCustomer } from "@/lib/supabase/database";

export async function AdminCustomerDirectory({ params, membershipView = false }: {
  params: AdminSearchParams; membershipView?: boolean;
}) {
  const { supabase } = await requireAdministrator();
  const path = membershipView ? "/admin/memberships" : "/admin/customers";
  const q = filterText(params.q);
  const membership = chooseFilter(params.membership, ["all", "free", "premium", "suspended"], "all");
  const status = chooseFilter(params.status, ["all", ...Object.keys(accountStatusLabels)], "all");
  const page = Math.min(readActivityPage(params.page), 10000);
  const { data, error } = await supabase.rpc("list_admin_customers", {
    p_search: q, p_membership: membership, p_status: status, p_page: page,
  });
  return (
    <>
      <form className="admin-panel admin-filters" method="get" action={path}>
        <label>Search customers<input type="search" name="q" defaultValue={q} placeholder="Name, username or email" maxLength={120} /></label>
        <label>Membership<select name="membership" defaultValue={membership}>
          <option value="all">All memberships</option><option value="free">Free</option>
          <option value="premium">Premium</option><option value="suspended">Premium suspended</option>
        </select></label>
        <label>Account status<select name="status" defaultValue={status}>
          <option value="all">All statuses</option>
          {Object.entries(accountStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button className="button button-primary" type="submit">Apply filters</button>
        {(q || membership !== "all" || status !== "all") && <Link className="button button-outline" href={path}>Reset</Link>}
      </form>
      {error || !data ? <AdminNotice error>The customer directory could not be loaded.</AdminNotice>
        : !data.rows.length ? <AdminNotice>No customers match these filters.</AdminNotice>
          : <CustomerTable rows={data.rows} membershipView={membershipView} />}
      {data && <AdminPager page={page} total={data.total} path={path} query={{ q, membership, status }} />}
    </>
  );
}

function CustomerTable({ rows, membershipView }: { rows: AdministratorCustomer[]; membershipView: boolean }) {
  return (
    <div className="admin-panel admin-table-wrap" tabIndex={0} role="region" aria-label={membershipView ? "Membership records" : "Customer records"}>
      <table className="admin-table">
        <thead><tr><th scope="col">Customer</th><th scope="col">Membership</th>
          <th scope="col">{membershipView ? "Activation date" : "Account status"}</th>
          <th scope="col">Registered</th><th scope="col">Details</th></tr></thead>
        <tbody>
          {rows.map((customer) => (
            <tr key={customer.user_id}>
              <td><strong>{customer.full_name}</strong><span>@{customer.username}</span><span>{customer.email ?? "Email unavailable"}</span></td>
              <td><span className={`admin-badge${customer.membership_suspended_at ? " admin-badge-warning" : ""}`}>
                {membershipLabel(customer.membership, Boolean(customer.membership_suspended_at))}
              </span></td>
              <td>{membershipView ? adminDate(customer.membership_activated_at) : accountStatusLabels[customer.account_status]}</td>
              <td className="admin-nowrap">{adminDate(customer.created_at)}</td>
              <td><Link href={membershipView ? `/admin/memberships/${customer.user_id}` : `/admin/customers/${customer.user_id}`}>
                {membershipView ? "Manage access" : "View profile"}<span className="sr-only"> {customer.full_name}</span>
              </Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
