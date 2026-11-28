import type { Metadata } from "next";
import { Activity, CheckCircle2, ClipboardCheck, FilePenLine, Gem, Users, UserRound } from "lucide-react";
import Link from "next/link";
import { AdminHeading, AdminNotice, AuditSummaryList } from "@/components/admin-display";
import { adminDate } from "@/lib/admin-display";
import { submissionLabels } from "@/lib/activity-workflow";
import { requireAdministrator } from "@/lib/account/session";

export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

const metrics = [
  { key: "customers", label: "Registered customers", icon: Users, href: "/admin/customers" },
  { key: "free_members", label: "Free members", icon: UserRound, href: "/admin/memberships?membership=free" },
  { key: "premium_members", label: "Premium members", icon: Gem, href: "/admin/memberships?membership=premium" },
  { key: "published_activities", label: "Published activities", icon: Activity, href: "/admin/activities?status=published" },
  { key: "draft_activities", label: "Draft activities", icon: FilePenLine, href: "/admin/activities?status=draft" },
  { key: "completed_activities", label: "Completed activities", icon: CheckCircle2, href: "/admin/submissions?status=completed" },
  { key: "pending_submissions", label: "Pending submissions", icon: ClipboardCheck, href: "/admin/submissions" },
] as const;

export default async function AdminPage() {
  const { supabase } = await requireAdministrator();
  const { data, error } = await supabase.rpc("get_admin_overview");
  return (
    <>
      <div className="admin-overview-hero">
        <AdminHeading title="Administrator overview" description="Review customer membership, activity publishing, and submissions."
          action={<Link className="button button-primary" href="/admin/activities/new">Create activity</Link>} />
      </div>
      {error || !data ? <AdminNotice error>Administrator statistics could not be loaded. Try again shortly.</AdminNotice> : (
        <>
          <section className="admin-metrics" aria-label="Workspace statistics">
            {metrics.map(({ key, label, icon: Icon, href }) => (
              <Link href={href} className="admin-metric admin-panel" key={key}>
                <span className="category-icon violet"><Icon size={20} aria-hidden="true" /></span>
                <span>{label}</span><strong>{data.counts[key].toLocaleString("en-NG")}</strong>
              </Link>
            ))}
          </section>
          <div className="admin-two-columns">
            <section className="admin-panel" aria-labelledby="recent-customers">
              <div className="admin-section-head"><h2 id="recent-customers">Recent registrations</h2><Link href="/admin/customers">All customers</Link></div>
              {data.customers.length ? <ul className="admin-feed">{data.customers.map((customer) => (
                <li key={customer.user_id}><div><Link href={`/admin/customers/${customer.user_id}`}>{customer.full_name}</Link>
                  <p>@{customer.username} · {adminDate(customer.created_at)}</p></div>
                  <span className="admin-badge">{customer.membership === "premium" ? "Premium" : "Free"}</span></li>
              ))}</ul> : <p className="admin-muted">No customer registrations yet.</p>}
            </section>
            <section className="admin-panel" aria-labelledby="recent-admin-submissions">
              <div className="admin-section-head"><h2 id="recent-admin-submissions">Recent submissions</h2><Link href="/admin/submissions">Review queue</Link></div>
              {data.submissions.length ? <ul className="admin-feed">{data.submissions.map((submission) => (
                <li key={submission.id}><div><Link href={`/admin/submissions/${submission.id}`}>{submission.activity_title}</Link>
                  <p>{submission.customer_name} · {adminDate(submission.created_at)}</p></div>
                  <span className="admin-badge">{submissionLabels[submission.status]}</span></li>
              ))}</ul> : <p className="admin-muted">No submissions yet.</p>}
            </section>
          </div>
          <section className="admin-panel" aria-labelledby="recent-admin-audit">
            <div className="admin-section-head"><h2 id="recent-admin-audit">Recent administrator actions</h2><Link href="/admin/audit">Audit history</Link></div>
            <AuditSummaryList records={data.audit} />
          </section>
        </>
      )}
    </>
  );
}
