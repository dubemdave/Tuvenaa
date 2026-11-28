import { activityApiAccess, activityResponse } from "@/lib/activity-api";
import { isActivityMediaKey, isActivityMediaType, isUuid } from "@/lib/activity-workflow";
import { streamActivityMedia } from "@/lib/private-activity-media";

export async function GET(request: Request, { params }: { params: Promise<{ activity: string }> }) {
  const { activity } = await params;
  const access = await activityApiAccess("premium");
  if (access.response) return access.response;
  if (!isUuid(activity)) return activityResponse({ error: "Media unavailable." }, 404);

  const { data, error } = await access.supabase.rpc("get_activity_content", { p_activity: activity });
  if (error) return activityResponse({ error: "Media access could not be checked." }, 503);
  if (!isActivityMediaKey(data?.media_key) || !isActivityMediaType(data?.media_type)) {
    return activityResponse({ error: "Media unavailable." }, 404);
  }
  return streamActivityMedia(request, access.supabase, data.media_key, data.media_type);
}
