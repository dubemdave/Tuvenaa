import { randomUUID } from "node:crypto";
import { activityApiAccess, activityResponse, readActivityBody, validActivityOrigin } from "@/lib/activity-api";
import { isActivityMediaKey, isActivityMediaType } from "@/lib/activity-workflow";
import { activityMediaBucket, activityMediaExtension, dashboardUploadLimit, streamActivityMedia } from "@/lib/private-activity-media";

export async function GET(request: Request) {
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  const params = new URL(request.url).searchParams;
  const key = params.get("key");
  const type = params.get("type");
  if (!isActivityMediaKey(key) || !isActivityMediaType(type)) return activityResponse({ error: "Media unavailable." }, 404);
  return streamActivityMedia(request, access.supabase, key, type);
}

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  if (request.headers.get("x-tuvenaa-media-rights") !== "confirmed") {
    return activityResponse({ error: "Confirm that you have authorization to use this media." }, 400);
  }
  const type = request.headers.get("content-type");
  if (!isActivityMediaType(type)) return activityResponse({ error: "Choose a supported audio or video file." }, 415);

  const bytes = await readActivityBody(request, dashboardUploadLimit);
  if (!bytes) return activityResponse({ error: "Dashboard uploads are limited to 4 MiB." }, 413);
  const extension = activityMediaExtension(type, bytes);
  if (!extension) return activityResponse({ error: "The file does not match its declared media type." }, 415);
  const key = `admin/${randomUUID()}.${extension}`;
  const { error } = await access.supabase.storage.from(activityMediaBucket)
    .upload(key, bytes, { contentType: type, upsert: false, cacheControl: "0" });
  return error
    ? activityResponse({ error: "The private upload could not be stored. Check your Storage configuration." }, 503)
    : activityResponse({ key, type }, 201);
}
