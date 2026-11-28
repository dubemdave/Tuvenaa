import Link from "next/link";
import { adminDate, adminPageSize, auditLabel, auditSummary, auditTarget } from "@/lib/admin-display";
import type { AdministratorAudit } from "@/lib/supabase/database";

export function AdminHeading({ title, description, action }: {
  title: string; description?: string; action?: React.ReactNode;
}) {
  return (
    <header className="admin-heading">
      <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action}
    </header>
  );
}

export function AdminNotice({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <p className={`admin-panel admin-notice${error ? " admin-error" : ""}`} role={error ? "status" : undefined}>{children}</p>;
}

export function AdminPager({ page, total, path, query = {}, label = "Pagination" }: {
  page: number; total: number; path: string; query?: Record<string, string>; label?: string;
}) {
  if (page <= 1 && total <= adminPageSize) return null;
  const href = (number: number) => `${path}?${new URLSearchParams({ ...query, page: String(number) })}`;
  return (
    <nav className="admin-pager" aria-label={label}>
      {page > 1 && <Link className="button button-outline" href={href(page - 1)}>Previous page</Link>}
      <span>Page {page} · {total.toLocaleString("en-NG")} records</span>
      {page * adminPageSize < total && <Link className="button button-outline" href={href(page + 1)}>Next page</Link>}
    </nav>
  );
}

export function AuditSummaryList({ records }: { records: AdministratorAudit[] }) {
  return records.length ? (
    <ul className="admin-feed">
      {records.map((record) => {
        const target = auditTarget(record);
        return <li key={record.id}>
          <div>
            {target ? <Link href={target}>{auditLabel(record)}</Link> : <strong>{auditLabel(record)}</strong>}
            <p>{record.actor_name ?? (record.actor_id ? "Administrator profile unavailable" : "Removed administrator")} · {adminDate(record.created_at, true)}</p>
            {auditSummary(record) && <p>{auditSummary(record)}</p>}
          </div>
        </li>;
      })}
    </ul>
  ) : <p className="admin-muted">No audit events have been recorded yet.</p>;
}
