import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { getSignedInUser } from "@/lib/account/session";
import { getAuthSettings, isDemoAuth, registrationEnabled } from "@/lib/supabase/server-config";
import { demoRegistrationMessage } from "@/lib/account/validation";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign Up" };

export default async function RegisterPage() {
  if (await getSignedInUser()) redirect("/dashboard");
  const demo = isDemoAuth();
  const settings = getAuthSettings();
  const enabled = Boolean(settings && registrationEnabled(settings));
  const notice = demo ? demoRegistrationMessage : settings && !enabled ? "Registration is currently closed. Existing customers can sign in." : undefined;
  return <AuthPage mode="register" enabled={!demo && enabled} notice={notice} />;
}
