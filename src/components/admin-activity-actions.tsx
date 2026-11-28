"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { adminPost } from "@/lib/admin-client";

export function AdminActivityActions({ id, published, archived }: { id: string; published: boolean; archived: boolean }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [archive, setArchive] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  async function run(operation: "publication" | "archive", reason?: FormDataEntryValue | null) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    try {
      await adminPost("/api/admin/activities", { operation, activityId: id, published: !published, reason });
      setArchive(false);
      setNotice({ text: operation === "archive" ? "Activity archived." : published ? "Activity unpublished." : "Activity published.", error: false });
      router.refresh();
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "The activity could not be updated.", error: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function archiveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("archive", new FormData(event.currentTarget).get("reason"));
  }

  return (
    <section className="admin-panel admin-editor-group" aria-labelledby="activity-publication">
      <h2 id="activity-publication">Publication</h2>
      <p className="admin-badge">{archived ? "Archived" : published ? "Published" : "Draft"}</p>
      {archived ? <p className="admin-muted">Archived activities are read-only. Existing submissions and completions remain available.</p> : (
        <>
          <p className="admin-muted">Publication uses the saved draft. Saving an edit returns a published activity to draft for review.</p>
          <div className="admin-actions">
            <button type="button" className="button button-primary" disabled={busy} onClick={() => void run("publication")}>
              {published ? "Unpublish activity" : "Publish activity"}
            </button>
            <button type="button" className="button button-outline" disabled={busy} aria-expanded={archive} onClick={() => setArchive(!archive)}>
              {archive ? "Cancel archive" : "Archive activity"}
            </button>
          </div>
          {archive && (
            <form className="admin-stacked-form" method="post" onSubmit={archiveActivity}>
              <p>This removes the activity from the catalogue and prevents further edits. Customer activity history is preserved.</p>
              <label>Reason for archiving<textarea name="reason" rows={3} required minLength={5} maxLength={500} /></label>
              <button type="submit" className="button button-outline" disabled={busy}>Confirm archive</button>
            </form>
          )}
        </>
      )}
      <p role="status" className={notice?.error ? "admin-error" : "admin-success"}>{notice?.text}</p>
    </section>
  );
}
