import { issueRecoveryGrant } from "@/lib/account/recovery";
import { isConfirmationToken, isConfirmationType, type ConfirmationType } from "@/lib/account/validation";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAuthSettings } from "@/lib/supabase/server-config";

const maximumFormBytes = 2048;

function redirectTo(path: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

function verificationError(result: "invalid" | "unavailable" | "origin", type?: ConfirmationType) {
  return redirectTo(`/auth/confirm?result=${result}${type ? `&type=${type}` : ""}`);
}

async function readForm(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(maximumFormBytes);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(new TextDecoder().decode(buffer.subarray(0, length)));
      if (length + value.byteLength > maximumFormBytes) {
        await reader.cancel();
        return null;
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const settings = getAuthSettings();
  if (!settings) return verificationError("unavailable");
  if (request.headers.get("origin") !== settings.origin) return verificationError("origin");

  const form = await readForm(request);
  const tokenHash = form?.get("tokenHash");
  const type = form?.get("type");
  if (!form || !isConfirmationType(type) || !isConfirmationToken(tokenHash) ||
      form.getAll("type").length !== 1 || form.getAll("tokenHash").length !== 1) {
    return verificationError("invalid", isConfirmationType(type) ? type : undefined);
  }

  try {
    const supabase = await createServerSupabase(type === "recovery");
    if (!supabase) return verificationError("unavailable", type);
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) {
      if (error.status === 0 || (error.status ?? 0) >= 500) {
        console.warn("[auth:confirmation] Verification provider unavailable", { type, status: error.status });
        return verificationError("unavailable", type);
      }
      return verificationError("invalid", type);
    }
    if (!data.user?.email_confirmed_at || !data.session) {
      if (data.session) await supabase.auth.signOut({ scope: "local" });
      return verificationError("invalid", type);
    }
    if (type === "signup") return redirectTo("/dashboard");

    const { data: verified } = await supabase.auth.getClaims(data.session.access_token);
    const sessionId = verified?.claims.session_id;
    if (verified?.claims.sub !== data.user.id || typeof sessionId !== "string") {
      await supabase.auth.signOut({ scope: "local" });
      return verificationError("unavailable", type);
    }
    await issueRecoveryGrant(data.user.id, sessionId);
    return redirectTo("/reset-password");
  } catch {
    console.warn("[auth:confirmation] Verification request failed", { type });
    return verificationError("unavailable", type);
  }
}
