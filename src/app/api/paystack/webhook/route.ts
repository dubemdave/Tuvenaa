import { activityResponse, readActivityBody } from "@/lib/activity-api";
import { paymentJson, paymentObject, validPaystackSignature } from "@/lib/payments/paystack";
import { paymentSettings, reconcilePayment } from "@/lib/payments/server";

export async function POST(request: Request) {
  const settings = paymentSettings();
  if (!settings) return activityResponse({ received: false }, 503);
  const raw = await readActivityBody(request, 256 * 1024);
  if (!raw) return activityResponse({ received: false }, 400);
  if (!validPaystackSignature(raw, request.headers, settings.key, settings.webhookSecret, Date.now(), settings.mode)) {
    return activityResponse({ received: false }, 401);
  }
  const body = paymentObject(paymentJson(raw.toString("utf8")));
  if (typeof body.event !== "string") return activityResponse({ received: false }, 400);
  if (body.event !== "charge.success") return activityResponse({ received: true });
  const reference = paymentObject(body.data).reference;
  if (typeof reference !== "string" || !settings.referencePattern.test(reference)) {
    return activityResponse({ received: true });
  }
  const { data, error } = await settings.db.from(settings.table).select("*").eq("reference", reference).maybeSingle();
  if (error) return activityResponse({ received: false }, 503);
  if (!data) return activityResponse({ received: true });
  const result = await reconcilePayment(settings, data);
  if (settings.mode === "live" && reference === process.env.TUVENAA_PAYSTACK_LIVE_PILOT_REFERENCE?.trim()) {
    console.info("Paystack pilot webhook", { reference, previous: data.status, status: result.status, retry: result.retry });
  }
  return activityResponse({ received: !result.retry }, result.retry ? 503 : 200);
}
