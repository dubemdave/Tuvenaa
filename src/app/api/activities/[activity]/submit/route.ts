import { activityApiAccess, activityDatabaseError, activityResponse, readActivityJson, validActivityOrigin } from "@/lib/activity-api";
import { isUuid, parseSubmission } from "@/lib/activity-workflow";

export async function POST(request: Request, { params }: { params: Promise<{ activity: string }> }) {
  const { activity } = await params;
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("premium");
  if (access.response) return access.response;
  if (!isUuid(activity)) return activityResponse({ error: "Activity unavailable." }, 404);
  const input = parseSubmission(await readActivityJson(request, 24000));
  if (!input) return activityResponse({ error: "Enter a valid response before submitting." }, 400);

  const { data, error } = await access.supabase.rpc("submit_activity", {
    p_activity: activity, p_request: input.requestId, p_response: input.response, p_revision: input.revision,
  });
  return error ? activityDatabaseError(error.code, "Check that each required response is complete.") : activityResponse(data);
}
