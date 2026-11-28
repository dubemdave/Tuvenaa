import { activityApiAccess, activityDatabaseError, activityResponse, readActivityJson, validActivityOrigin } from "@/lib/activity-api";
import { isObject, isReviewDecision, isSubmissionStatus, isUuid, parseActivityDraft } from "@/lib/activity-workflow";

export async function GET(request: Request) {
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  const params = new URL(request.url).searchParams;
  const activityId = params.get("activityId");
  if (activityId !== null) {
    if (!isUuid(activityId)) return activityResponse({ error: "Provide a valid activity ID." }, 400);
    const { data, error } = await access.supabase.rpc("get_activity_admin_draft", { p_activity: activityId });
    return error ? activityDatabaseError(error.code) : activityResponse({ activity: data });
  }
  const status = params.get("status") ?? "submitted";
  const offset = params.get("offset") ?? "0";
  if (!isSubmissionStatus(status) || !/^\d{1,6}$/.test(offset)) {
    return activityResponse({ error: "Provide a supported submission status and offset." }, 400);
  }
  const { data, error } = await access.supabase.rpc("list_activity_submissions", { p_status: status, p_offset: Number(offset) });
  return error ? activityDatabaseError(error.code) : activityResponse({ submissions: data });
}

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  const input = await readActivityJson(request, 180000);
  if (!isObject(input)) return activityResponse({ error: "Provide a valid JSON activity operation." }, 400);

  if (input.operation === "save") {
    const draft = parseActivityDraft(input.activity);
    const id = input.activityId ?? null;
    if (!draft || (id !== null && !isUuid(id))) return activityResponse({ error: "Check the activity fields and quiz or media configuration." }, 400);
    const { data, error } = await access.supabase.rpc("save_activity", { p_activity: id, p_data: draft });
    return error ? activityDatabaseError(error.code) : activityResponse({ id: data }, id === null ? 201 : 200);
  }

  if (input.operation === "publication" && isUuid(input.activityId) && typeof input.published === "boolean") {
    const { data, error } = await access.supabase.rpc("set_activity_publication", { p_activity: input.activityId, p_published: input.published });
    return error ? activityDatabaseError(error.code, "Confirm that the content rights and required private media are ready.") : activityResponse({ id: data });
  }

  if (input.operation === "archive" && isUuid(input.activityId) &&
      typeof input.reason === "string" && input.reason.trim().length >= 5 && input.reason.trim().length <= 500) {
    const { data, error } = await access.supabase.rpc("archive_activity", { p_activity: input.activityId, p_reason: input.reason.trim() });
    return error ? activityDatabaseError(error.code) : activityResponse({ id: data });
  }

  if (input.operation === "review" && isUuid(input.submissionId) && isReviewDecision(input.decision) &&
      (input.note === undefined || (typeof input.note === "string" && input.note.trim().length <= 1000))) {
    if (input.decision === "reject" && (typeof input.note !== "string" || input.note.trim().length < 5)) {
      return activityResponse({ error: "Enter a reason the customer can act on." }, 400);
    }
    const { data, error } = await access.supabase.rpc("review_activity_submission", {
      p_submission: input.submissionId, p_decision: input.decision,
      ...(typeof input.note === "string" ? { p_note: input.note } : {}),
    });
    return error ? activityDatabaseError(error.code) : activityResponse(data);
  }
  return activityResponse({ error: "Provide a supported activity operation." }, 400);
}
