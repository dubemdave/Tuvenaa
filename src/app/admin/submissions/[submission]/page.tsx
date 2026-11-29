import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeading, AdminNotice } from "@/components/admin-display";
import { AdminReviewControl } from "@/components/admin-review-control";
import { requireAdministrator } from "@/lib/account/session";
import { getActivityCategory, isUuid, submissionLabels } from "@/lib/activity-workflow";
import { adminDate } from "@/lib/admin-display";

export const metadata: Metadata = { title: "Submission Review" };

export default async function AdminSubmissionPage({ params }: { params: Promise<{ submission: string }> }) {
  const { supabase } = await requireAdministrator();
  const { submission } = await params;
  if (!isUuid(submission)) notFound();
  const { data, error } = await supabase.rpc("get_admin_submission", { p_submission: submission });
  if (error) return <AdminNotice error>The submitted response could not be loaded.</AdminNotice>;
  if (!data) notFound();
  const { response } = data;
  return (
    <>
      <Link href="/admin/submissions" className="admin-back-link">Back to submissions</Link>
      <AdminHeading title={data.activity_title} description={`Submitted by ${data.customer_name} on ${adminDate(data.created_at, true)}.`}
        action={<span className="admin-badge">{submissionLabels[data.status]}</span>} />
      <div className="admin-two-columns">
        <section className="admin-panel admin-editor-group" aria-labelledby="submitted-response">
          <h2 id="submitted-response">Submitted response</h2>
          {"text" in response ? <p className="activity-instructions">{response.text}</p>
            : <ol className="admin-response-choices">{response.choices.map((choice, index) => <li key={index}>Question {index + 1}: {typeof choice === "number" ? `option ${choice + 1}` : choice}</li>)}</ol>}
        </section>
        <section className="admin-panel admin-editor-group" aria-labelledby="review-requirements">
          <h2 id="review-requirements">Completion requirements</h2>
          <p className="activity-instructions">{data.review_requirements ?? "Completion requirements were not recorded for this earlier submission."}</p>
          <dl className="admin-details">
            <div><dt>Category</dt><dd>{getActivityCategory(data.category_id)?.title ?? data.category_id}</dd></div>
            <div><dt>Submitted activity revision</dt><dd>{data.activity_revision}</dd></div>
            <div><dt>Recorded virtual reward</dt><dd>{data.reward_points} TP</dd></div>
          </dl>
          <Link className="admin-back-link" href={`/admin/activities/${data.activity_id}`}>View current activity record</Link>
        </section>
      </div>
      <section className="admin-panel admin-editor-group" aria-labelledby="submission-decision">
        <h2 id="submission-decision">Review decision</h2>
        {data.reviewed_at && <p>Last reviewed by {data.reviewer_name ?? "Administrator profile unavailable"} · {adminDate(data.reviewed_at, true)}</p>}
        {data.review_note && <p className="activity-instructions">{data.review_note}</p>}
        <AdminReviewControl id={submission} status={data.status} />
      </section>
    </>
  );
}
