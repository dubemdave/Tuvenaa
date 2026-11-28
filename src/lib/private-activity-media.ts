import "server-only";
import { activityResponse, activityResponseHeaders } from "@/lib/activity-api";
import { getAuthSettings } from "@/lib/supabase/server-config";
import type { createServerSupabase } from "@/lib/supabase/server";

export const activityMediaBucket = "tuvenaa-activity-media";
export const dashboardUploadLimit = 4 * 1024 * 1024;

const extensions: Record<string, string> = {
  "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/wav": "wav", "video/mp4": "mp4", "video/webm": "webm",
};

export function activityMediaExtension(type: string, bytes: Buffer) {
  if (!Object.hasOwn(extensions, type) || bytes.length < 12) return null;
  const valid = type === "audio/mpeg" ? bytes.toString("ascii", 0, 3) === "ID3" ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
    : type === "audio/wav" ? bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE"
      : type === "video/webm" ? bytes.readUInt32BE(0) === 0x1a45dfa3
        : bytes.toString("ascii", 4, 8) === "ftyp";
  return valid ? extensions[type] : null;
}

export async function streamActivityMedia(
  request: Request, supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabase>>>, key: string, type: string,
) {
  // Callers check identity and entitlement first. The user's token keeps Storage RLS in force.
  const { data } = await supabase.auth.getSession();
  const settings = getAuthSettings();
  if (!settings || !data.session) return activityResponse({ error: "Sign in to continue." }, 401);

  const headers = new Headers({ apikey: settings.key, Authorization: `Bearer ${data.session.access_token}`, "Accept-Encoding": "identity" });
  const range = request.headers.get("range");
  if (range) {
    if (!/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range)) {
      return activityResponse({ error: "Unsupported media range." }, 416);
    }
    headers.set("Range", range);
  }
  const path = key.split("/").map(encodeURIComponent).join("/");
  try {
    const media = await fetch(`${settings.url}/storage/v1/object/authenticated/${activityMediaBucket}/${path}`, {
      headers, cache: "no-store", redirect: "error", signal: request.signal,
    });
    const encoding = media.headers.get("content-encoding");
    if ((media.status !== 200 && media.status !== 206) || (encoding && encoding !== "identity") ||
        media.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== type) {
      await media.body?.cancel();
      return activityResponse({ error: "Media unavailable." }, media.status === 416 ? 416 : 404);
    }
    const outgoing = new Headers({ ...activityResponseHeaders, "Content-Type": type });
    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = media.headers.get(name);
      if (value) outgoing.set(name, value);
    }
    return new Response(media.body, { status: media.status, headers: outgoing });
  } catch {
    return activityResponse({ error: "Media temporarily unavailable." }, 503);
  }
}
