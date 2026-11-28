import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { getSignedInUser } from "@/lib/account/session";
import { getAuthSettings } from "@/lib/supabase/server-config";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign In" };

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ reason?: string | string[] }>;
}) {
  if (await getSignedInUser()) redirect("/dashboard");
  const { reason } = await searchParams;
  const enabled = Boolean(getAuthSettings());
  const notice = reason === "password-updated" ? "Password updated. Sign in with your new password."
    : enabled && reason === "session-required" ? "Sign in to access your account." : undefined;
  return <AuthPage mode="login" enabled={enabled} notice={notice} />;
}
