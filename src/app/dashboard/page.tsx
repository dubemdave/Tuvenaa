import type { Metadata } from "next";
import { ArrowUpRight, CalendarDays, CheckCircle2, Gem, Gift, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PortalCategories } from "@/components/portal-categories";
import { CompletionHistory, PointsHistory } from "@/components/activity-history";
import { membershipLabel, PortalMembership, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { serviceFeeDisclosure } from "@/lib/activities";
import { promotionalImages } from "@/lib/promotional-images";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { profile, access, supabase, user, testPremium } = await requireAccount();
  const [statistics, completions, points, welcome] = await Promise.all([
    supabase.rpc("get_activity_dashboard"),
    supabase.from("activity_completions").select("id,activity_title,points_awarded,completed_at").eq("user_id", user.id)
      .order("completed_at", { ascending: false }).order("id", { ascending: false }).limit(5),
    supabase.from("tune_point_events").select("event_key,points,transaction_type,created_at").eq("user_id", user.id)
      .order("created_at", { ascending: false }).order("event_key", { ascending: false }).limit(6),
    supabase.from("tune_point_events").select("points").eq("user_id", user.id)
      .eq("event_key", "welcome").eq("transaction_type", "welcome").maybeSingle(),
  ]);
  const number = new Intl.NumberFormat("en-NG");
  const welcomePoints = welcome.error ? null : (welcome.data?.points ?? null);
  const metrics = [
    { label: "Membership", value: membershipLabel(access.membership, Boolean(access.membership_suspended_at), testPremium), icon: Gem },
    { label: "TunePoints", value: number.format(access.tune_points), icon: Sparkles },
    { label: "Activities completed", value: number.format(access.completed_activities), icon: CheckCircle2 },
  ];

  return (
    <>
      <section className="portal-welcome" aria-labelledby="welcome-title">
        <Image src={promotionalImages.culture.src} alt={promotionalImages.culture.alt} fill preload sizes="(max-width: 720px) 100vw, 780px" />
        <div className="portal-welcome-copy">
          <p className="portal-eyebrow"><span /> Your Tuvenaa account</p>
          <h1 id="welcome-title">Welcome, <span>{profile.full_name}.</span></h1>
          <p>See your membership and activity progress, and explore what’s coming to Tuvenaa.</p>
          <div className="portal-welcome-reward">
            <span className="category-icon violet"><Gift size={23} aria-hidden="true" /></span>
            <div className="portal-welcome-reward-copy">
              <h2>{welcomePoints === null ? "Your rewards" : "One-time welcome bonus"}</h2>
              {welcomePoints !== null && <strong>{number.format(welcomePoints)} TunePoints</strong>}
              <small>{welcome.error ? "The welcome bonus could not be loaded." : "Virtual reward points"}</small>
            </div>
            <Link href="/dashboard/rewards" className="button button-outline">View rewards <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section aria-label="Account overview" className="portal-metrics">
        {metrics.map(({ label, value, icon: Icon }) => (
          <article key={label} className="portal-panel portal-metric">
            <span className="category-icon violet"><Icon size={20} aria-hidden="true" /></span>
            <h2>{label}</h2>
            <strong>{value}</strong>
          </article>
        ))}
      </section>

      <section className="portal-panel portal-today" aria-labelledby="today-title">
        <span className="category-icon mint"><CalendarDays size={20} aria-hidden="true" /></span>
        <div>
          <h2 id="today-title">Today’s activity progress</h2>
          {statistics.data && !statistics.error ? (
            <dl className="activity-statistics">
              <div><dt>Completed today</dt><dd>{number.format(statistics.data.today_completed)}</dd></div>
              <div><dt>Pending submissions</dt><dd>{number.format(statistics.data.pending_submissions)}</dd></div>
            </dl>
          ) : <p role="status">Activity statistics are temporarily unavailable.</p>}
        </div>
      </section>
      <TunePointsNotice compact />

      <section className="portal-section" aria-labelledby="portal-activities-title">
        <div className="portal-section-heading">
          <div><h2 id="portal-activities-title">Activity categories</h2><p>{serviceFeeDisclosure}</p></div>
          <Link href="/dashboard/activities" className="button button-outline">View activities</Link>
        </div>
        <PortalCategories membership={access.membership} suspended={Boolean(access.membership_suspended_at)} />
      </section>

      <div className="activity-dashboard-history">
        <section className="portal-panel activity-detail" aria-labelledby="recent-completions">
          <h2 id="recent-completions">Recent completions</h2>
          {completions.error ? <p role="status">Recent completions could not be loaded.</p> : <CompletionHistory entries={completions.data ?? []} />}
          <Link href="/dashboard/activities/history" className="button button-outline">View activity history</Link>
        </section>
        <section className="portal-panel activity-detail" aria-labelledby="recent-tunepoints">
          <h2 id="recent-tunepoints">Recent TunePoints transactions</h2>
          {points.error ? <p role="status">Recent transactions could not be loaded.</p> : <PointsHistory entries={points.data ?? []} />}
        </section>
      </div>
      <PortalMembership current={access.membership} suspended={Boolean(access.membership_suspended_at)} testPremium={testPremium} overview />
    </>
  );
}
