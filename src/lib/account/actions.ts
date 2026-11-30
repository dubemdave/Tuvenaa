"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthSettings, isDemoAuth, registrationEnabled } from "@/lib/supabase/server-config";
import { clearAccountCookies, createServerSupabase } from "@/lib/supabase/server";
import {
  demoRegistrationMessage, formValue, policyVersion, readEmail, readNewPassword, readProfile, unavailableMessage, type FormState,
} from "./validation";
import { clearRecoveryCookies, getRecoveryClient } from "./recovery";
import { requireAccount } from "./session";

function error(message: string): FormState {
  return { status: "error", message };
}

function success(message: string): FormState {
  return { status: "success", message };
}

const signupAcknowledgment: FormState = {
  status: "notice",
  message: "If this address can receive a confirmation, check your inbox and spam folder. If you already have an account, sign in or use password recovery. If no email arrives, wait before retrying or contact support.",
};
const signupUnavailable = "Registration is temporarily unavailable. Try again later or contact support if it continues.";

function registrationFailure(code: string | undefined, status: number | undefined): FormState {
  // Keep address-specific outcomes indistinguishable from a new signup.
  if (code === "user_already_exists" || code === "email_exists" || code === "over_email_send_rate_limit") {
    return signupAcknowledgment;
  }
  if (code === "weak_password") return error("Choose a stronger password. Use a longer, unique password or passphrase.");
  if (code === "email_address_invalid" || (code === "validation_failed" && status === 422)) {
    return error("Check your email and registration details. Use an address that can receive confirmation mail.");
  }
  if (code === "over_request_rate_limit") return error("Too many requests. Wait a few minutes before trying again.");

  console.warn("[auth:registration] Provider rejected signup", {
    code: code && /^[a-z0-9_]{1,64}$/.test(code) ? code : "unknown",
    status: Number.isInteger(status) ? status : undefined,
  });
  // Auth can report username conflicts and email delivery errors as a generic 500.
  // A different response would reveal whether the request reached the account trigger.
  if (code === "unexpected_failure" || code === "email_address_not_authorized" || status === 500) {
    return signupAcknowledgment;
  }
  return error(signupUnavailable);
}

export async function registerAccount(_: FormState, form: FormData): Promise<FormState> {
  if (isDemoAuth()) return error(demoRegistrationMessage);
  const settings = getAuthSettings();
  if (!settings) return error(unavailableMessage);
  if (!registrationEnabled(settings)) return error(signupUnavailable);
  const requestOrigin = (await headers()).get("origin");
  if (requestOrigin !== settings.origin) {
    return error("Open Tuvenaa at its configured website address before registering. Use the same address to open the confirmation link.");
  }

  const profile = readProfile(form);
  if ("error" in profile) return error(profile.error);
  const email = readEmail(form);
  if (!email) return error("Enter a valid email address.");
  const password = readNewPassword(form);
  if ("error" in password) return error(password.error);
  if (formValue(form, "policyVersion") !== policyVersion) return error("Reload the registration page to review the current policies.");
  if (formValue(form, "adultEligibility") !== "yes") return error("Confirm you are at least 18 years old to create an account.");
  if (formValue(form, "acceptTerms") !== "yes") return error("Accept the Terms of Use to continue.");

  const supabase = await createServerSupabase();
  if (!supabase) return error(unavailableMessage);
  const { data, error: signupError } = await supabase.auth.signUp({
    email, password: password.password,
    options: {
      emailRedirectTo: `${settings.origin}/auth/confirm`,
      data: {
        ...profile.profile,
        terms_accepted: true,
        adult_confirmed: true,
        terms_version: policyVersion,
        privacy_version: policyVersion,
      },
    },
  }).catch(() => {
    console.warn("[auth:registration] Signup request failed");
    return { data: null, error: null };
  });

  if (data?.session) {
    console.warn("[auth:registration] Provider returned a session before email confirmation");
    await supabase.auth.signOut({ scope: "local" });
    return error("Email verification is unavailable. Contact support before using this account.");
  }
  if (signupError) return registrationFailure(signupError.code, signupError.status);
  return data?.user ? signupAcknowledgment : error(signupUnavailable);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = readEmail(form);
  const password = formValue(form, "password");
  if (!email || !password || password.length > 256) return error("Enter a valid email address and password.");
  const supabase = await createServerSupabase();
  if (!supabase) return error(unavailableMessage);
  const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
  if (authError || !data.user?.email_confirmed_at) return error("Unable to sign in. Check your credentials and confirm your email address.");
  redirect("/dashboard");
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = readEmail(form);
  if (!email) return error("Enter a valid email address.");
  const settings = getAuthSettings();
  if (!settings) return error(unavailableMessage);
  const requestOrigin = (await headers()).get("origin");
  if (requestOrigin && requestOrigin !== settings.origin) {
    return error("Open Tuvenaa at its configured website address to request a reset link.");
  }

  const supabase = await createServerSupabase();
  if (!supabase) return error(unavailableMessage);
  const unavailable = "Password recovery is temporarily unavailable. Try again later or contact support.";
  const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${settings.origin}/auth/confirm` })
    .catch(() => null);
  if (!result) {
    console.warn("[auth:recovery] Recovery request failed before a provider response");
    return error(unavailable);
  }
  if (result.error) {
    const { code, status } = result.error;
    console.warn("[auth:recovery] Provider reported a recovery failure", {
      code: code && /^[a-z0-9_]{1,64}$/.test(code) ? code : "unknown",
      status: Number.isInteger(status) ? status : undefined,
    });
    if (code === "over_request_rate_limit") return error("Too many requests. Wait a few minutes before trying again.");
    if (status === 0) return error(unavailable);
  }

  // Delivery failures and per-address limits can reveal whether an account exists.
  return {
    status: "notice",
    message: "If password recovery is available for this address, a reset link may arrive within a few minutes. Check your inbox and spam folder. If no link arrives, wait before trying again or contact support.",
  };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = readNewPassword(form);
  if ("error" in password) return error(password.error);
  const supabase = await getRecoveryClient();
  if (!supabase) return error("Your reset session has expired. Request a new password reset link.");

  const { error: updateError } = await supabase.auth.updateUser({ password: password.password });
  if (updateError) return error("Could not update the password. Try a different password or request a new link.");
  await supabase.auth.signOut({ scope: "global" });
  await clearRecoveryCookies();
  await clearAccountCookies();
  redirect("/login?reason=password-updated");
}

export async function signOut() {
  const supabase = await createServerSupabase();
  if (!supabase) redirect("/login");
  await supabase.auth.signOut({ scope: "local" });
  await clearAccountCookies();
  redirect("/login");
}

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const account = await requireAccount();
  const result = readProfile(form);
  if ("error" in result) return error(result.error);
  const { data, error: updateError } = await account.supabase.from("profiles")
    .update(result.profile).eq("user_id", account.user.id).select("user_id").maybeSingle();
  if (updateError?.code === "23505") return error("That username cannot be used. Choose a different one.");
  if (updateError || !data) return error("Could not save your profile. Try again.");
  revalidatePath("/dashboard", "layout");
  return success("Profile saved.");
}
