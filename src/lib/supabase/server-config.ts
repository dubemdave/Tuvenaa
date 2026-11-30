import "server-only";
import { isNetlifyDeployment, isProductionDeployment } from "@/lib/deployment";
import { getSupabaseSettings } from "./config";

export const recoveryStorageName = "tuvenaa-recovery-session";
export const recoveryGrantName = "tuvenaa-recovery-grant";
export const accountStorageName = "tuvenaa-account-session";
export const developmentProject = "rqvcjmnprolbeqrsdjec";

export function isDemoAuth() {
  return process.env.TUVENAA_AUTH_MODE === "demo";
}

export function registrationEnabled(settings: NonNullable<ReturnType<typeof getAuthSettings>>) {
  const hostname = new URL(settings.origin).hostname;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  return local || process.env.TUVENAA_SIGNUP_ENABLED === "true";
}

export function getAuthSettings() {
  const production = isProductionDeployment();
  if (isNetlifyDeployment() && !production) return null;

  const supabase = getSupabaseSettings();
  const siteUrl = process.env.TUVENAA_SITE_URL?.trim();
  const recoverySecret = process.env.TUVENAA_RECOVERY_SECRET?.trim();
  if (!supabase || !siteUrl || !recoverySecret || !/^[\da-f]{64}$/i.test(recoverySecret)) return null;

  if (production) {
    const project = process.env.TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF?.trim();
    if (!project || !/^[a-z]{20}$/.test(project) || project === developmentProject ||
        supabase.url !== `https://${project}.supabase.co`) return null;
  }

  try {
    const site = new URL(siteUrl);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
    if ((production && (loopback || site.protocol !== "https:")) ||
        (site.protocol !== "https:" && !(loopback && site.protocol === "http:")) ||
        site.username || site.password || site.pathname !== "/" || site.search || site.hash) {
      return null;
    }
    return { ...supabase, origin: site.origin, secure: site.protocol === "https:", recoverySecret };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(secure: boolean, recovery = false) {
  return {
    name: recovery ? recoveryStorageName : accountStorageName,
    path: recovery ? "/reset-password" : "/",
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
  };
}
