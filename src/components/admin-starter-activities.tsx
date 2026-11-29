"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminPost } from "@/lib/admin-client";

export function AdminStarterActivities({ lessons }: { lessons: { key: string; title: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function importDrafts() {
    if (busy) return;
    setBusy(true);
    let created = 0;
    let finished = 0;
    try {
      for (const { key, title } of lessons) {
        setNotice(`Importing ${finished + 1} of ${lessons.length} · ${title}`);
        const result = await adminPost<{ created: boolean }>("/api/admin/activities/starter", { key });
        created += Number(result.created);
        finished++;
      }
      setNotice(`${created} new drafts imported. ${finished - created} previously imported activities kept as-is.`);
    } catch (error) {
      setNotice(`Import stopped after ${finished} of ${lessons.length}. ${error instanceof Error ? error.message : "Try again shortly."}`);
    } finally {
      setBusy(false);
      if (created) router.refresh();
    }
  }

  return (
    <section className="admin-panel admin-editor-group" aria-labelledby="starter-activities">
      <h2 id="starter-activities">Starter activity collection</h2>
      <p>Import {lessons.length} original listening, digital skills, educational, and animation activities. Review and publish the drafts when ready.</p>
      <div><button className="button button-outline" disabled={busy} type="button" onClick={importDrafts}>{busy ? "Importing…" : "Import starter drafts"}</button></div>
      <p role="status">{notice}</p>
    </section>
  );
}
