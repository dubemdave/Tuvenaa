import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminNotice, AdminPager } from "@/components/admin-display";
import { requireAdministrator } from "@/lib/account/session";
import { activities } from "@/lib/activities";
import { readActivityPage } from "@/lib/activity-queries";
import { getActivityCategory, submissionLabels } from "@/lib/activity-workflow";
import { adminDate, chooseFilter, filterText, type AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Review Submissions" };

export default async function AdminSubmissionsPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const { supabase } = await requireAdministrator();
  const params = await searchParams;
  const page = Math.min(readActivityPage(params.page), 10000);
  const status = chooseFilter(params.status, ["pending", "all", ...Object.keys(submissionLabels)], "pending");
  const category = chooseFilter(params.category, ["all", ...activities.map(({ id }) => id)], "all");
  const customer = filterText(params.customer);
  const { data, error } = await supabase.rpc("list_admin_submissions", {
    p_status: status, p_customer: customer, p_category: category, p_page: page,
  });
  return (
    <>
      <AdminHeading title="Submissions" description="Open the review queue and record decisions with customer-visible feedback." />
      <form className="admin-panel admin-filters" method="get" action="/admin/submissions">
        <label>Customer<input type="search" name="customer" maxLength={120} defaultValue={customer} placeholder="Name, username or email" /></label>
        <label>Submission status<select name="status" defaultValue={status}>
          <option value="pending">Pending review</option><option value="all">All statuses</option>
          {Object.entries(submissionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>Category<select name="category" defaultValue={category}>
          <option value="all">All categories</option>
          {activities.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select></label>
        <button type="submit" className="button button-primary">Apply filters</button>
      </form>
      {error || !data ? <AdminNotice error>The review queue could not be loaded.</AdminNotice>
        : !data.rows.length ? <AdminNotice>No submissions match these filters.</AdminNotice> : (
          <div className="admin-panel admin-table-wrap" tabIndex={0} role="region" aria-label="Submission records">
            <table className="admin-table">
              <thead><tr><th scope="col">Activity</th><th scope="col">Customer</th><th scope="col">Status</th>
                <th scope="col">Submitted (Lagos)</th><th scope="col">Details</th></tr></thead>
              <tbody>{data.rows.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.activity_title}</strong><span>{getActivityCategory(row.category_id)?.title ?? row.category_id}</span></td>
                  <td>{row.customer_name}<span>@{row.customer_username}</span></td>
                  <td><span className="admin-badge">{submissionLabels[row.status]}</span></td>
                  <td className="admin-nowrap">{adminDate(row.created_at, true)}</td>
                  <td><Link href={`/admin/submissions/${row.id}`}>Open submission<span className="sr-only"> {row.activity_title} by {row.customer_name}</span></Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      {data && <AdminPager page={page} total={data.total} path="/admin/submissions" query={{ status, category, customer }} />}
    </>
  );
}
