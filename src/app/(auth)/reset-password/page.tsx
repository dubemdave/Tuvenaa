import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { getRecoveryClient } from "@/lib/account/recovery";
import { getAuthSettings } from "@/lib/supabase/server-config";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function ResetPasswordPage() {
  const enabled = Boolean(await getRecoveryClient());
  const notice = !enabled && getAuthSettings() ? "Open a valid recovery link before setting a new password." : undefined;
  return <AuthPage mode="reset-password" enabled={enabled} notice={notice} />;
}
