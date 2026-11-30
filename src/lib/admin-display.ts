import type { AccountStatus, AdministratorAudit } from "@/lib/supabase/database";

export const adminPageSize = 20;
export type AdminSearchParams = Record<string, string | string[] | undefined>;

export function filterText(input: string | string[] | undefined) {
  return typeof input === "string" ? input.trim().slice(0, 120) : "";
}

export function chooseFilter(input: string | string[] | undefined, choices: readonly string[], fallback: string) {
  return typeof input === "string" && choices.includes(input) ? input : fallback;
}

const date = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });
const timestamp = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });

export function adminDate(value: string | null, includeTime = false) {
  return value ? (includeTime ? timestamp : date).format(new Date(value)) : "Not recorded";
}

export const accountStatusLabels: Record<AccountStatus, string> = {
  verified: "Verified", pending_verification: "Pending verification", restricted: "Restricted",
};

const operationLabels: Record<string, string> = {
  "activity.created": "Activity created", "activity.updated": "Activity edited", "activity.published": "Activity published",
  "activity.unpublished": "Activity unpublished", "activity.archived": "Activity archived",
  "submission.under_review": "Submission moved to review", "submission.approve": "Submission approved",
  "submission.reject": "Submission rejected", "membership.suspended": "Premium access suspended",
  "membership.restored": "Premium access restored",
  "membership.manual_transfer_confirmed": "Manual transfer confirmed",
};

export function auditLabel(record: AdministratorAudit) {
  return operationLabels[record.operation] ?? record.operation;
}

export function auditSummary(record: AdministratorAudit) {
  const { reason, feedback, title, activity_title, status, reward_points, bank_reference } = record.details;
  return [title ?? activity_title, reason ?? feedback, status ? String(status).replaceAll("_", " ") : null,
    typeof reward_points === "number" ? `${reward_points} TP reward` : null, bank_reference ? `Bank reference: ${bank_reference}` : null].filter(Boolean).join(" · ");
}

export function auditTarget(record: AdministratorAudit) {
  const section = record.operation.split(".")[0];
  if (section === "activity") return `/admin/activities/${record.target_id}`;
  if (section === "submission") return `/admin/submissions/${record.target_id}`;
  if (section === "membership") return `/admin/customers/${record.target_id}#membership-history`;
  return null;
}
