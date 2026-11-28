"use client";

import { createClient } from "@supabase/supabase-js";
import { getSupabaseSettings } from "./config";
import type { Database } from "./database";

// The browser client is for public queries. All account operations run on the server.
export function createBrowserSupabase() {
  const settings = getSupabaseSettings();
  if (!settings) return null;
  return createClient<Database>(settings.url, settings.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
