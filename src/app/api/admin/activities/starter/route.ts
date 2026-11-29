import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { activityApiAccess, activityDatabaseError, activityResponse, readActivityJson, validActivityOrigin } from "@/lib/activity-api";
import { isObject } from "@/lib/activity-workflow";
import { activityMediaBucket, activityMediaExtension } from "@/lib/private-activity-media";
import { isStarterKey, starterDraft, starterLessons } from "@/lib/starter-activity-collection";

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  const input = await readActivityJson(request, 512);
  if (!isObject(input) || !isStarterKey(input.key)) return activityResponse({ error: "Choose a starter activity." }, 400);
  const lesson = starterLessons[input.key];
  let media: { key: string; type: string } | null = null;
  if (lesson.media) {
    const type = lesson.media.endsWith(".wav") ? "audio/wav" : "video/webm";
    let bytes: Buffer;
    try {
      bytes = await readFile(join(process.cwd(), "content/starter-activities/media", lesson.media));
    } catch {
      return activityResponse({ error: "The starter media file is unavailable in this deployment." }, 503);
    }
    const extension = activityMediaExtension(type, bytes);
    if (!extension) return activityResponse({ error: "The starter media file could not be read." }, 503);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const key = `admin/starter-${input.key}-${digest}.${extension}`;
    const { error } = await access.supabase.storage.from(activityMediaBucket).upload(key, bytes, { contentType: type, upsert: false, cacheControl: "0" });
    if (error && error.statusCode !== "409" && error.statusCode !== "Duplicate" && !("code" in error && error.code === "ResourceAlreadyExists")) {
      return activityResponse({ error: "The starter media could not be stored in the private bucket." }, 503);
    }
    media = { key, type };
  }
  const draft = starterDraft(lesson, media);
  if (!draft) return activityResponse({ error: "The starter draft could not be prepared." }, 503);
  const { data, error } = await access.supabase.rpc("import_starter_activity", { p_key: input.key, p_data: draft });
  return error ? activityDatabaseError(error.code) : activityResponse(data, data.created ? 201 : 200);
}
