"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { adminPost } from "@/lib/admin-client";
import { isReviewDecision, submissionLabels } from "@/lib/activity-workflow";
import type { SubmissionResult, SubmissionStatus } from "@/lib/supabase/database";

export function AdminReviewControl({ id, status }: { id: string; status: SubmissionStatus }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const decision = submitter instanceof HTMLButtonElement ? submitter.value : null;
    if (!isReviewDecision(decision)) return;
    const note = String(new FormData(form).get("note") ?? "").trim();
    if (decision === "reject" && note.length < 5) {
      setNotice({ text: "Enter a reason the customer can act on.", error: true });
      form.querySelector("textarea")?.focus();
      return;
    }
    lock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await adminPost<SubmissionResult>("/api/admin/activities", {
        operation: "review", submissionId: id, decision, note,
      });
      form.reset();
      setNotice({ text: `Recorded status: ${submissionLabels[result.status]}.`, error: false });
      router.refresh();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "The review could not be recorded.", error: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="admin-editor-group">
      {status === "submitted" || status === "under_review" ? (
        <form className="admin-stacked-form" method="post" onSubmit={submit} aria-busy={busy}>
          <label>Customer-visible feedback<textarea name="note" maxLength={1000} rows={4} />
            <small>A reason is required for rejection. Approval issues the recorded virtual reward once.</small>
          </label>
          <div className="admin-actions">
            {status === "submitted" && <button type="submit" value="under_review" className="button button-outline" disabled={busy}>Mark under review</button>}
            <button type="submit" value="approve" className="button button-primary" disabled={busy}>Approve submission</button>
            <button type="submit" value="reject" className="button button-outline" disabled={busy}>Reject submission</button>
          </div>
        </form>
      ) : <p className="admin-muted">This submission has a final decision.</p>}
      <p role="status" className={notice?.error ? "admin-error" : "admin-success"}>{notice?.text}</p>
    </div>
  );
}
