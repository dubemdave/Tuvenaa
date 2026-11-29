import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminNotice, AdminPager } from "@/components/admin-display";
import { AdminStarterActivities } from "@/components/admin-starter-activities";
import { requireAdministrator } from "@/lib/account/session";
import { activities } from "@/lib/activities";
import { readActivityPage } from "@/lib/activity-queries";
import { activityTypeLabels, getActivityCategory } from "@/lib/activity-workflow";
import { adminDate, adminPageSize, chooseFilter, type AdminSearchParams } from "@/lib/admin-display";
import { starterLessons } from "@/lib/starter-activity-collection";

export const metadata: Metadata = { title: "Manage Activities" };

export default async function AdminActivitiesPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const { supabase } = await requireAdministrator();
  const params = await searchParams;
  const page = Math.min(readActivityPage(params.page), 10000);
  const status = chooseFilter(params.status, ["all", "draft", "published", "archived"], "all");
  const category = chooseFilter(params.category, ["all", ...activities.map(({ id }) => id)], "all");
  const query = supabase.from("activities").select("*", { count: "exact" });
  if (status === "archived") query.not("archived_at", "is", null);
  else if (status !== "all") query.is("archived_at", null).eq("published", status === "published");
  if (category !== "all") query.eq("category_id", category);
  const { data, count, error } = await query.order("updated_at", { ascending: false }).order("id", { ascending: false })
    .range((page - 1) * adminPageSize, page * adminPageSize - 1);
  return (
    <>
      <AdminHeading title="Activities" description="Create drafts, review authorized content and manage publication."
        action={<Link className="button button-primary" href="/admin/activities/new">Create activity</Link>} />
      <AdminStarterActivities lessons={Object.entries(starterLessons).map(([key, lesson]) => ({ key, title: lesson.title }))} />
      <form className="admin-panel admin-filters" method="get" action="/admin/activities">
        <label>Publication status<select name="status" defaultValue={status}>
          <option value="all">All states</option><option value="draft">Draft</option>
          <option value="published">Published</option><option value="archived">Archived</option>
        </select></label>
        <label>Category<select name="category" defaultValue={category}>
          <option value="all">All categories</option>
          {activities.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select></label>
        <button type="submit" className="button button-primary">Apply filters</button>
      </form>
      {error ? <AdminNotice error>The activity directory could not be loaded.</AdminNotice>
        : !data?.length ? <AdminNotice>No activities match these filters.</AdminNotice> : (
          <div className="admin-panel admin-table-wrap" tabIndex={0} role="region" aria-label="Activity records">
            <table className="admin-table">
              <thead><tr><th scope="col">Activity</th><th scope="col">Category</th><th scope="col">Status</th>
                <th scope="col">Virtual reward</th><th scope="col">Updated</th><th scope="col">Details</th></tr></thead>
              <tbody>{data.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.title}</strong><span>{activityTypeLabels[item.activity_type]} · {item.estimated_minutes} min</span>
                    {item.is_demo && <span className="admin-badge">Demonstration activity</span>}</td>
                  <td>{getActivityCategory(item.category_id)?.title ?? item.category_id}</td>
                  <td><span className={`admin-badge${item.published ? " admin-badge-success" : ""}`}>
                    {item.archived_at ? "Archived" : item.published ? "Published" : "Draft"}
                  </span></td>
                  <td>{item.reward_points} TP</td>
                  <td className="admin-nowrap">{adminDate(item.updated_at)}</td>
                  <td><Link href={`/admin/activities/${item.id}`}>{item.archived_at ? "View activity" : "Edit activity"}
                    <span className="sr-only"> {item.title}</span></Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      {count !== null && <AdminPager page={page} total={count} path="/admin/activities" query={{ status, category }} />}
    </>
  );
}
