import { createHmac, timingSafeEqual } from "node:crypto";
import { membershipAmountKobo, membershipCurrency, type PaymentMode, type MembershipPayment } from "./model";

const api = "https://api.paystack.co";
export const paystackCheckoutPattern = /^https:\/\/checkout\.paystack\.com\/[A-Za-z0-9_-]+$/;
export const testSecretPattern = /^sk_test_[A-Za-z0-9]+$/;
export const liveSecretPattern = /^sk_live_[A-Za-z0-9]+$/;
export const liveApiKeyPattern = /^(?:sk|rk)_live_[A-Za-z0-9]+$/;
export const webhookSecretPattern = /^whsec_[A-Za-z0-9_-]+$/;
export const paymentPurpose = "tuvenaa_test_premium_membership";
const purposes = { test: paymentPurpose, live: "tuvenaa_live_premium_membership" };

export function paymentObject(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

export function paymentJson(value: string): unknown {
  try { return JSON.parse(value) as unknown; } catch { return null; }
}

async function requestPaystack(key: string, mode: PaymentMode, path: string, body?: Record<string, unknown>) {
  if (!(mode === "live" ? liveApiKeyPattern : testSecretPattern).test(key)) return null;
  try {
    const response = await fetch(api + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) return null;
    const result = paymentObject(await response.json());
    return result.status === true ? paymentObject(result.data) : null;
  } catch {
    return null;
  }
}

export async function initializePaystack(key: string, payment: MembershipPayment, callback: string, cancel: string, mode: PaymentMode = "test") {
  const result = await requestPaystack(key, mode, "/transaction/initialize", {
    amount: membershipAmountKobo,
    currency: membershipCurrency,
    email: payment.customer_email,
    reference: payment.reference,
    callback_url: callback,
    metadata: JSON.stringify({ tuvenaa_user_id: payment.user_id, purpose: purposes[mode], cancel_action: cancel }),
  });
  const url = result?.authorization_url;
  return result?.reference === payment.reference && typeof url === "string" && paystackCheckoutPattern.test(url) ? url : null;
}

export function matchesPayment(value: Record<string, unknown>, payment: MembershipPayment, mode: PaymentMode = "test") {
  const customer = paymentObject(value.customer);
  const metadata = paymentObject(typeof value.metadata === "string" ? paymentJson(value.metadata) : value.metadata);
  return value.reference === payment.reference && value.domain === mode
    && value.amount === membershipAmountKobo && value.amount === payment.amount_kobo
    && value.currency === membershipCurrency && value.currency === payment.currency
    && typeof customer.email === "string" && customer.email.toLowerCase() === payment.customer_email
    && metadata.tuvenaa_user_id === payment.user_id && metadata.purpose === purposes[mode];
}

export async function verifyPaystack(key: string, reference: string, mode: PaymentMode = "test") {
  return requestPaystack(key, mode, `/transaction/verify/${encodeURIComponent(reference)}`);
}

function equalSignature(value: string, expected: Buffer) {
  return /^[a-f\d]{128}$/i.test(value) && timingSafeEqual(Buffer.from(value, "hex"), expected);
}

export function validPaystackSignature(raw: Buffer, headers: Headers, key: string, webhookSecret?: string, time = Date.now(), mode: PaymentMode = "test") {
  if (webhookSecret) {
    const signature = headers.get("paystack-signature");
    if (!signature || !webhookSecretPattern.test(webhookSecret)) return false;
    const fields = signature.split(",").map((part) => part.trim());
    const timestamps = fields.filter((part) => part.startsWith("t="));
    const timestamp = timestamps[0]?.slice(2);
    if (timestamps.length !== 1 || !timestamp || !/^\d{1,12}$/.test(timestamp)
      || Math.abs(Math.floor(time / 1000) - Number(timestamp)) > 300) return false;
    const expected = createHmac("sha512", webhookSecret).update(`${timestamp}.`).update(raw).digest();
    return fields.some((part) => {
      const match = /^v1=whk_[A-Za-z0-9_-]+:([a-f\d]{128})$/i.exec(part);
      return Boolean(match && equalSignature(match[1], expected));
    });
  }
  // Paystack can send both headers. Until a dedicated secret is configured,
  // authenticate the raw body using the API key for the configured environment.
  const legacy = headers.get("x-paystack-signature");
  return (mode === "live" ? liveSecretPattern : testSecretPattern).test(key) && legacy !== null
    && equalSignature(legacy, createHmac("sha512", key).update(raw).digest());
}
