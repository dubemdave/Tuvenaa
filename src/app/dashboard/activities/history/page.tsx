import type { Metadata } from "next";
import Link from "next/link";
import { CompletionHistory } from "@/components/activity-history";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";
import { lagosDate, submissionLabels } from "@/lib/activity-workflow";

export const metadata: Metadata = { title: "Activity History" };
const pageSize = 20;

export default async function ActivityHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { supabase, user } = await requireAccount();
  const { page: raw } = await searchParams;
  const page = readActivityPage(raw);
  const start = (page - 1) * pageSize;
  const [result, attempts] = await Promise.all([
    supabase.from("activity_completions").select("id,activity_title,points_awarded,completed_at")
      .eq("user_id", user.id).order("completed_at", { ascending: false }).order("id", { ascending: false })
      .range(start, start + pageSize),
    supabase.from("activity_submissions").select("id,activity_title,status,review_note,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(20),
  ]);
  const rows = result.data ?? [];
  return (
    <>
      <PortalHeading title="Completed activity history.">Review your verified activity completions and awarded TunePoints.</PortalHeading>
      <section className="portal-panel">
        {result.error ? <p role="status">Your activity history could not be loaded.</p> : <CompletionHistory entries={rows.slice(0, pageSize)} />}
        <nav className="activity-filters" aria-label="History pagination">
          {page > 1 && <Link className="button button-outline" href={`?page=${page - 1}`}>Newer completions</Link>}
          {rows.length > pageSize && <Link className="button button-outline" href={`?page=${page + 1}`}>Older completions</Link>}
        </nav>
      </section>
      <section className="portal-panel activity-detail" aria-labelledby="recent-submissions">
        <h2 id="recent-submissions">Recent submissions</h2>
        {attempts.error ? <p role="status">Your submissions could not be loaded.</p> : attempts.data?.length ? (
          <ul className="activity-history">
            {attempts.data.map((attempt) => (
              <li key={attempt.id}>
                <div><strong>{attempt.activity_title}</strong><time dateTime={attempt.created_at}>{lagosDate.format(new Date(attempt.created_at))}</time>
                  {attempt.review_note && <p>{attempt.review_note}</p>}</div>
                <span>{submissionLabels[attempt.status]}</span>
              </li>
            ))}
          </ul>
        ) : <p className="portal-muted">No responses have been submitted yet.</p>}
      </section>
      <TunePointsNotice compact />
    </>
  );
}
