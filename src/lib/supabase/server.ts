import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database";
import { accountStorageName, getAuthSettings, sessionCookieOptions } from "./server-config";

export async function createServerSupabase(recovery = false) {
  const settings = getAuthSettings();
  if (!settings) return null;

  const cookieStore = await cookies();
  return createServerClient<Database>(settings.url, settings.key, {
    cookieOptions: sessionCookieOptions(settings.secure, recovery),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(updates) {
        for (const { name, value, options } of updates) {
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Server Components cannot write cookies. The Proxy refreshes normal sessions.
          }
        }
      },
    },
  });
}

export async function clearAccountCookies() {
  const store = await cookies();
  for (const { name } of store.getAll()) {
    if (name === accountStorageName || name.startsWith(`${accountStorageName}.`)) {
      store.set(name, "", { path: "/", maxAge: 0, httpOnly: true, secure: getAuthSettings()?.secure, sameSite: "lax" });
    }
  }
}
