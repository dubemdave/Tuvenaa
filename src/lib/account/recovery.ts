import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createServerSupabase } from "@/lib/supabase/server";
import { getAuthSettings, recoveryGrantName, recoveryStorageName } from "@/lib/supabase/server-config";

const lifetime = 10 * 60;
const recoveryPath = "/reset-password";

function signature(secret: string, userId: string, sessionId: string, expires: number) {
  return createHmac("sha256", Buffer.from(secret, "hex")).update(`${userId}:${sessionId}:${expires}`).digest();
}

export async function issueRecoveryGrant(userId: string, sessionId: string) {
  const settings = getAuthSettings();
  if (!settings) return;
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  const mac = signature(settings.recoverySecret, userId, sessionId, expires).toString("base64url");
  (await cookies()).set(recoveryGrantName, `${expires}.${mac}`, {
    httpOnly: true, secure: settings.secure, sameSite: "lax", path: recoveryPath, maxAge: lifetime,
  });
}

export async function getRecoveryClient() {
  const settings = getAuthSettings();
  if (!settings) return null;
  const ticket = (await cookies()).get(recoveryGrantName)?.value;
  const match = /^(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(ticket ?? "");
  if (!match) return null;

  const expires = Number(match[1]);
  const now = Math.floor(Date.now() / 1000);
  if (expires <= now || expires > now + lifetime) return null;

  const supabase = await createServerSupabase(true);
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || typeof claims.session_id !== "string") return null;

  const expected = signature(settings.recoverySecret, claims.sub, claims.session_id, expires);
  const actual = Buffer.from(match[2], "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? supabase : null;
}

export async function clearRecoveryCookies() {
  const settings = getAuthSettings();
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (name === recoveryGrantName || name === recoveryStorageName || name.startsWith(`${recoveryStorageName}.`)) {
      cookieStore.set(name, "", { path: recoveryPath, maxAge: 0, httpOnly: true, secure: settings?.secure, sameSite: "lax" });
    }
  }
}
