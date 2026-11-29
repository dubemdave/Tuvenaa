import { notFound } from "next/navigation";
import Link from "next/link";
import { ActivityCatalogueSection, ActivityServiceNotice } from "@/components/activity-catalogue";
import { ActivitySubmissionForm } from "@/components/activity-submission-form";
import { ActivityMediaPlayer } from "@/components/activity-media-player";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount, requirePremiumAccount } from "@/lib/account/session";
import { readActivityPage } from "@/lib/activity-queries";
import { activityTypeLabels, getActivityCategory, isUuid, lagosDate, submissionLabels } from "@/lib/activity-workflow";

export default async function ActivityPage({ params, searchParams }: {
  params: Promise<{ activity: string }>; searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { activity } = await params;
  if (activity === "culture") {
    await requireAccount();
    return (
      <>
        <Link href="/dashboard/activities" className="back-link">Back to the activity library</Link>
        <PortalHeading title="Chat Foreigners">Coming soon</PortalHeading>
        <p className="portal-panel">Live conversation and booking are unavailable.</p>
      </>
    );
  }
  const { supabase, user } = await requirePremiumAccount();
  const category = getActivityCategory(activity);
  if (category) {
    const page = readActivityPage((await searchParams).page);
    return (
      <>
        <PortalHeading title={category.title}>{category.description}</PortalHeading>
        <p className="portal-panel">Separate service fee · <strong>{category.fee}</strong>. Service booking and payment are unavailable.</p>
        <ActivityCatalogueSection supabase={supabase} category={category.id} page={page} />
        <TunePointsNotice />
      </>
    );
  }
  if (!isUuid(activity)) notFound();

  const { data: item, error } = await supabase.from("activities").select("*").eq("id", activity).eq("published", true).maybeSingle();
  if (error) return <p className="portal-panel" role="status">The activity could not be loaded. Try again shortly.</p>;
  if (!item) notFound();
  const [content, latest] = await Promise.all([
    supabase.rpc("get_activity_content", { p_activity: item.id }),
    supabase.from("activity_submissions").select("status,review_note,created_at").eq("user_id", user.id)
      .eq("activity_id", item.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const submission = latest.data;
  const showForm = content.data && !latest.error && (!submission || submission.status === "rejected");
  const media = content.data?.media_key ? `/api/activities/${item.id}/media` : null;
  return (
    <>
      <Link href="/dashboard/activities" className="back-link">Back to the activity library</Link>
      <PortalHeading title={item.title}>{item.description}</PortalHeading>
      <p className="activity-meta">{activityTypeLabels[item.activity_type]} · {item.estimated_minutes} min</p>
      {item.is_demo && <p className="activity-demo">Demonstration activity</p>}
      {submission && (
        <section className="portal-panel activity-detail" aria-labelledby="submission-status">
          <h2 id="submission-status">Your submission</h2>
          <p><strong>{submissionLabels[submission.status]}</strong> · {lagosDate.format(new Date(submission.created_at))}</p>
          {submission.review_note && <p>{submission.review_note}</p>}
        </section>
      )}
      {content.error || latest.error ? <p className="portal-panel" role="status">Activity details or submission status could not be loaded. Try again shortly.</p>
        : !content.data ? <section className="portal-panel"><ActivityServiceNotice item={item} /></section> : (
          <section className="portal-panel activity-detail" aria-labelledby="activity-instructions">
            <p className="activity-points">Included with Premium · {item.reward_points} TP for verified completion</p>
            <h2 id="activity-instructions">Instructions</h2>
            <p className="activity-instructions">{content.data.instructions}</p>
            {content.data.completion_requirements && <p className="activity-instructions"><strong>Completion requirements</strong><br />{content.data.completion_requirements}</p>}
            {media && (item.activity_type === "audio" || item.activity_type === "video") && (
              <ActivityMediaPlayer source={media} type={item.activity_type} title={item.title} />
            )}
            {content.data.questions.length > 0 && <p>Pass mark: {content.data.passing_percent}%.</p>}
            {showForm && <ActivitySubmissionForm activityId={item.id} revision={item.revision} questions={content.data.questions} retry={Boolean(submission)} />}
          </section>
        )}
      <TunePointsNotice />
    </>
  );
}
