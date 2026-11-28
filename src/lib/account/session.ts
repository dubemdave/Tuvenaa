import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { hasPremiumAccess } from "@/lib/membership-access";
import { hasConfiguredTestPremium } from "@/lib/payments/server";

export const getSignedInUser = cache(async () => {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  return !error && data.user?.email_confirmed_at ? { supabase, user: data.user } : null;
});

export const requireAccount = cache(async () => {
  const identity = await getSignedInUser();
  if (!identity) redirect("/login?reason=session-required");
  const { supabase, user } = identity;

  const [profile, access] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("account_access").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  if (profile.error || access.error || !profile.data || !access.data) {
    redirect("/account-unavailable");
  }
  const testPremium = access.data.role === "customer" && access.data.membership === "free"
    && await hasConfiguredTestPremium(supabase);
  const membership = testPremium ? "premium" : access.data.membership;
  return { ...identity, profile: profile.data, access: { ...access.data, membership }, testPremium };
});

export async function requireAdministrator() {
  const account = await requireAccount();
  if (account.access.role !== "administrator") notFound();
  return account;
}

export async function requirePremiumAccount() {
  const account = await requireAccount();
  if (!hasPremiumAccess(account.access)) redirect("/dashboard/membership");
  return account;
}
