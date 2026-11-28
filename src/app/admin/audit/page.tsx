import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeading, AdminNotice, AdminPager } from "@/components/admin-display";
import { requireAdministrator } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";
import { adminDate, auditLabel, auditSummary, auditTarget, type AdminSearchParams } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Audit History" };

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const { supabase } = await requireAdministrator();
  const page = Math.min(readActivityPage((await searchParams).page), 10000);
  const { data, error } = await supabase.rpc("list_admin_audit", { p_page: page });
  return (
    <>
      <AdminHeading title="Audit History" description="Review recorded changes to activities, submissions and membership access." />
      {error || !data ? <AdminNotice error>The audit history could not be loaded.</AdminNotice>
        : !data.rows.length ? <AdminNotice>No audit records on this page.</AdminNotice> : (
          <div className="admin-panel admin-table-wrap" tabIndex={0} role="region" aria-label="Administrator audit records">
            <table className="admin-table">
              <thead><tr><th scope="col">Action</th><th scope="col">Administrator</th><th scope="col">Affected record</th>
                <th scope="col">Time (Lagos)</th><th scope="col">Reason or summary</th></tr></thead>
              <tbody>{data.rows.map((record) => {
                const target = auditTarget(record);
                return <tr key={record.id}>
                  <td><strong>{auditLabel(record)}</strong></td>
                  <td>{record.actor_name ?? "Administrator profile unavailable"}
                    {record.actor_id && <code className="admin-id">{record.actor_id}</code>}</td>
                  <td>{target ? <Link href={target}><code>{record.target_id}</code></Link> : <code>{record.target_id}</code>}</td>
                  <td className="admin-nowrap">{adminDate(record.created_at, true)}</td>
                  <td>{auditSummary(record) || "—"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
      {data && <AdminPager page={page} total={data.total} path="/admin/audit" />}
    </>
  );
}
