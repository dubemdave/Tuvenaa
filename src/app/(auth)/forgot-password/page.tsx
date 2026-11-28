import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { getAuthSettings } from "@/lib/supabase/server-config";

export const metadata: Metadata = { title: "Forgot Password" };

export default function ForgotPasswordPage() {
  return <AuthPage mode="forgot-password" enabled={Boolean(getAuthSettings())} />;
}
