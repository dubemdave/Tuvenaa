import { activityApiAccess, activityDatabaseError, activityResponse, readActivityJson, validActivityOrigin } from "@/lib/activity-api";
import { isObject, isUuid } from "@/lib/activity-workflow";

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  const input = await readActivityJson(request, 5000);
  if (!isObject(input) || !isUuid(input.customerId) || typeof input.suspended !== "boolean" ||
      typeof input.reason !== "string" || input.reason.trim().length < 5 || input.reason.trim().length > 500) {
    return activityResponse({ error: "Provide a customer, access decision and a reason of 5–500 characters." }, 400);
  }
  const { data, error } = await access.supabase.rpc("set_membership_access", {
    p_customer: input.customerId, p_suspended: input.suspended, p_reason: input.reason.trim(),
  });
  return error ? activityDatabaseError(error.code) : activityResponse(data);
}
