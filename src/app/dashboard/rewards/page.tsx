import type { Metadata } from "next";
import Link from "next/link";
import { PointsHistory } from "@/components/activity-history";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";

export const metadata: Metadata = { title: "TunePoints History" };
const pageSize = 20;

export default async function RewardsPage({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const [{ supabase, user }, query] = await Promise.all([requireAccount(), searchParams]);
  const page = readActivityPage(query.page);
  const start = (page - 1) * pageSize;
  const { data, error } = await supabase.from("tune_point_events")
    .select("event_key,points,transaction_type,created_at").eq("user_id", user.id)
    .order("created_at", { ascending: false }).order("event_key", { ascending: false })
    .range(start, start + pageSize);
  const entries = data ?? [];

  return (
    <>
      <Link href="/dashboard" className="back-link">Back to dashboard</Link>
      <PortalHeading title="Your rewards.">Review your welcome bonus and verified activity rewards.</PortalHeading>
      <TunePointsNotice />
      <section className="portal-panel activity-detail" aria-labelledby="points-history">
        <h2 id="points-history">TunePoints history</h2>
        {error ? <p role="status">Your TunePoints history could not be loaded. Try again shortly.</p>
          : <PointsHistory entries={entries.slice(0, pageSize)} />}
        {!error && (page > 1 || entries.length > pageSize) && (
          <nav className="activity-filters" aria-label="Rewards pagination">
            {page > 1 && <Link className="button button-outline" href={`?page=${page - 1}`}>Newer rewards</Link>}
            {entries.length > pageSize && <Link className="button button-outline" href={`?page=${page + 1}`}>Older rewards</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
