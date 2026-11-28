import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database";
import { getAuthSettings, sessionCookieOptions } from "@/lib/supabase/server-config";

export async function proxy(request: NextRequest) {
  const settings = getAuthSettings();
  let response = NextResponse.next({ request });

  if (settings && request.nextUrl.pathname !== "/auth/confirm") {
    const recovery = request.nextUrl.pathname === "/reset-password";
    const supabase = createServerClient<Database>(settings.url, settings.key, {
      cookieOptions: sessionCookieOptions(settings.secure, recovery),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(updates) {
          for (const { name, value } of updates) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of updates) response.cookies.set(name, value, options);
        },
      },
    });
    await supabase.auth.getClaims();
  }

  response.headers.set("Cache-Control", "private, no-store");
  // Native form submissions and Server Actions need the origin even before hydration.
  const needsOrigin = !request.nextUrl.pathname.startsWith("/api/");
  response.headers.set("Referrer-Policy", needsOrigin ? "strict-origin" : "no-referrer");
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/api/activities/:path*", "/api/admin/:path*", "/login", "/register", "/forgot-password", "/reset-password", "/auth/confirm", "/account-unavailable"],
};
