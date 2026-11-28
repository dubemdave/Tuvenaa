import "server-only";
import { getSignedInUser } from "@/lib/account/session";
import { getAuthSettings } from "@/lib/supabase/server-config";
import { hasPremiumAccess } from "@/lib/membership-access";
import { hasConfiguredTestPremium } from "@/lib/payments/server";

export const activityResponseHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function activityResponse(value: unknown, status = 200) {
  return Response.json(value, { status, headers: activityResponseHeaders });
}

export async function activityApiAccess(required: "premium" | "administrator") {
  const identity = await getSignedInUser();
  if (!identity) return { response: activityResponse({ error: "Sign in to continue." }, 401) } as const;
  const { supabase, user } = identity;
  const { data, error } = await supabase.from("account_access").select("membership,role,membership_suspended_at").eq("user_id", user.id).maybeSingle();
  if (error) return { response: activityResponse({ error: "Account access could not be checked." }, 503) } as const;
  const allowed = required === "premium"
    ? data && (hasPremiumAccess(data) || (data.role === "customer" && !data.membership_suspended_at && await hasConfiguredTestPremium(supabase)))
    : data?.role === "administrator";
  if (!allowed) return { response: activityResponse({ error: required === "premium" ? "Premium access is required." : "Administrator access is required." }, 403) } as const;
  return { supabase } as const;
}

export function validActivityOrigin(request: Request) {
  const origin = getAuthSettings()?.origin;
  return Boolean(origin && request.headers.get("origin") === origin);
}

export async function readActivityBody(request: Request, max: number) {
  if (Number(request.headers.get("content-length")) > max || !request.body) return null;
  const reader = request.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      chunks.push(result.value);
    }
    return Buffer.concat(chunks, size);
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function readActivityJson(request: Request, max: number): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return null;
  const body = await readActivityBody(request, max);
  if (!body) return null;
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)) as unknown;
  } catch {
    return null;
  }
}

export function activityDatabaseError(code: string, invalidMessage = "Check the activity details and try again.") {
  if (code === "42501") return activityResponse({ error: "This operation is unavailable for your account." }, 403);
  if (code === "P0002") return activityResponse({ error: "The activity or submission could not be found." }, 404);
  if (code === "40001") return activityResponse({ error: "The activity changed. Reload before submitting again." }, 409);
  if (code.startsWith("22") || code.startsWith("23")) return activityResponse({ error: invalidMessage }, 400);
  return activityResponse({ error: "The activity service could not complete this request. Try again." }, 503);
}
