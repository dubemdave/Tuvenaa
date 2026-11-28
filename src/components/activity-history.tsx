import { lagosDate } from "@/lib/activity-workflow";
import type { ActivityCompletion, TunePointEvent } from "@/lib/supabase/database";

type CompletionSummary = Pick<ActivityCompletion, "id" | "activity_title" | "points_awarded" | "completed_at">;
type PointSummary = Pick<TunePointEvent, "event_key" | "points" | "transaction_type" | "created_at">;

export function CompletionHistory({ entries }: { entries: CompletionSummary[] }) {
  return entries.length ? (
    <ul className="activity-history">
      {entries.map((entry) => (
        <li key={entry.id}>
          <div><strong>{entry.activity_title}</strong><time dateTime={entry.completed_at}>{lagosDate.format(new Date(entry.completed_at))}</time></div>
          <span className="activity-points">{entry.points_awarded} TP</span>
        </li>
      ))}
    </ul>
  ) : <p className="portal-muted">No completed activities have been recorded yet.</p>;
}

const eventTitles: Record<TunePointEvent["transaction_type"], string> = {
  welcome: "Welcome reward", opening_balance: "Starting balance reconciliation", activity_completion: "Activity completion",
};

export function PointsHistory({ entries }: { entries: PointSummary[] }) {
  return entries.length ? (
    <ul className="activity-history">
      {entries.map((entry) => (
        <li key={entry.event_key}>
          <div><strong>{eventTitles[entry.transaction_type]}</strong><time dateTime={entry.created_at}>{lagosDate.format(new Date(entry.created_at))}</time></div>
          <span className="activity-points">{entry.points > 0 ? "+" : ""}{entry.points} TP</span>
        </li>
      ))}
    </ul>
  ) : <p className="portal-muted">No TunePoints transactions have been recorded yet.</p>;
}
