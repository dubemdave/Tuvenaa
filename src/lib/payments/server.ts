import "server-only";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isProductionDeployment } from "@/lib/deployment";
import type { Database } from "@/lib/supabase/database";
import { developmentProject, getAuthSettings } from "@/lib/supabase/server-config";
import { checkoutCallbackPath, checkoutReturnPath, livePaymentReferencePattern, paymentReferencePattern, type PaymentMode, type PaymentStatus, type MembershipPayment } from "./model";
import { initializePaystack, liveApiKeyPattern, liveSecretPattern, matchesPayment, paystackCheckoutPattern, testSecretPattern, verifyPaystack, webhookSecretPattern } from "./paystack";

function liveEnvironment() {
  const settings = getAuthSettings();
  const project = process.env.TUVENAA_PAYSTACK_LIVE_PROJECT_REF?.trim();
  if (!isProductionDeployment() || process.env.TUVENAA_PAYSTACK_LIVE_ENABLED !== "true" ||
      process.env.TUVENAA_PAYSTACK_TEST_ENABLED === "true" || !settings?.secure ||
      !project || project === developmentProject || project === process.env.TUVENAA_PAYSTACK_TEST_PROJECT_REF?.trim() ||
      !/^[a-z]{20}$/.test(project) || settings.url !== `https://${project}.supabase.co`) return null;
  return settings;
}

export function paymentTable(mode: PaymentMode): "membership_live_payments" | "membership_test_payments" {
  return mode === "live" ? "membership_live_payments" : "membership_test_payments";
}

function testEnvironment() {
  const settings = getAuthSettings();
  const project = process.env.TUVENAA_PAYSTACK_TEST_PROJECT_REF?.trim();
  if (process.env.TUVENAA_PAYSTACK_TEST_ENABLED !== "true" || isProductionDeployment() ||
      !project || !/^[a-z]{20}$/.test(project) || settings?.url !== `https://${project}.supabase.co`) return null;
  return settings;
}

export async function hasConfiguredTestPremium(supabase: SupabaseClient<Database>) {
  if (!testEnvironment()) return false;
  const { data, error } = await supabase.rpc("has_my_test_premium");
  return !error && data === true;
}

function settingsFor(mode: PaymentMode, auth: ReturnType<typeof getAuthSettings>) {
  const key = (mode === "live" ? process.env.PAYSTACK_LIVE_SECRET_KEY : process.env.PAYSTACK_TEST_SECRET_KEY)?.trim();
  const webhookSecret = (mode === "live" ? process.env.PAYSTACK_LIVE_WEBHOOK_SECRET : process.env.PAYSTACK_TEST_WEBHOOK_SECRET)?.trim() || undefined;
  const serviceKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!auth || !key || !(mode === "live" ? liveApiKeyPattern : testSecretPattern).test(key) || !serviceKey || !/^sb_secret_[A-Za-z0-9_-]+$/.test(serviceKey) ||
      (mode === "live" && !liveSecretPattern.test(key) && !webhookSecret) ||
      (webhookSecret && !webhookSecretPattern.test(webhookSecret))) return null;
  const db = createClient<Database>(auth.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(7000) }),
    },
  });
  return {
    db, key, webhookSecret, origin: auth.origin, mode, table: paymentTable(mode),
    referencePattern: mode === "live" ? livePaymentReferencePattern : paymentReferencePattern,
  };
}

export function paymentTestSettings() {
  return settingsFor("test", testEnvironment());
}

export function paymentSettings() {
  return paymentTestSettings() ?? settingsFor("live", liveEnvironment());
}

export function paymentHistoryMode(): PaymentMode {
  return isProductionDeployment() ? "live" : "test";
}

type PaymentSettings = NonNullable<ReturnType<typeof paymentSettings>>;

export async function canStartCheckout(settings: PaymentSettings) {
  if (settings.mode === "test") return true;
  if (process.env.TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED !== "true") return false;
  const { data, error } = await settings.db.rpc("live_membership_checkout_open");
  return !error && data === true;
}

export async function startCheckout(settings: PaymentSettings, user: string) {
  if (!(await canStartCheckout(settings))) return { kind: "unavailable" } as const;
  const { data, error } = await settings.db.rpc(settings.mode === "live" ? "reserve_live_membership_payment" : "reserve_test_membership_payment", {
    p_user: user,
    p_reference: `TVN-${settings.mode === "live" ? "L" : "T"}-${randomUUID().replaceAll("-", "")}`,
  });
  if (error || !data) return { kind: "unavailable" } as const;
  const { payment, initialize } = data;
  if (payment.checkout_url && paystackCheckoutPattern.test(payment.checkout_url)) {
    return { kind: "checkout", url: payment.checkout_url } as const;
  }
  if (initialize) {
    const url = await initializePaystack(
      settings.key, payment,
      new URL(checkoutCallbackPath, settings.origin).href,
      new URL(checkoutReturnPath(payment.reference, true), settings.origin).href,
      settings.mode,
    );
    if (url) {
      const saved = await settings.db.rpc(settings.mode === "live" ? "record_live_membership_checkout" : "record_test_membership_checkout", { p_reference: payment.reference, p_url: url });
      if (!saved.error && saved.data) return { kind: "checkout", url } as const;
    }
  }
  return { kind: "waiting", reference: payment.reference } as const;
}

export async function reconcilePayment(settings: PaymentSettings, payment: MembershipPayment, cancelled = false) {
  if (payment.status === "successful" || payment.status === "failed") {
    return { status: payment.status, retry: false };
  }
  const verified = await verifyPaystack(settings.key, payment.reference, settings.mode);
  if (!verified && !payment.checkout_url && payment.status === "pending" && !cancelled) {
    return { status: "pending" as const, retry: true };
  }
  const matched = verified !== null && matchesPayment(verified, payment, settings.mode);
  let result: Exclude<PaymentStatus, "pending"> = "verification_pending";
  if (matched && verified.status === "success") result = "successful";
  else if (matched && (verified.status === "failed" || verified.status === "reversed")) result = "failed";
  else if ((matched && verified.status === "abandoned") || cancelled) result = "cancelled";

  const { data, error } = await settings.db.rpc(settings.mode === "live" ? "record_live_membership_result" : "record_test_membership_result", {
    p_reference: payment.reference,
    p_state: result,
    ...(result === "successful" ? {
      p_domain: settings.mode, p_amount: payment.amount_kobo, p_currency: payment.currency,
      p_email: payment.customer_email, p_user: payment.user_id,
    } : {}),
  });
  if (error || !data) return { status: "verification_pending" as const, retry: true };
  return { status: data, retry: verified === null || (matched && result === "verification_pending") };
}
