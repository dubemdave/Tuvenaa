import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = process.env;
const origin = "https://tuvenaa.com";
const webhook = origin + "/api/paystack/webhook";
const endpoints = "/integration/webhooks/endpoints";

class PreflightError extends Error {}

function requireCheck(condition, message) {
  if (!condition) throw new PreflightError(message);
}

function request(url, options) {
  return fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(9000) });
}

async function check() {
  requireCheck(env.NETLIFY === "true" && env.CONTEXT === "production" &&
    env.TUVENAA_SITE_URL?.replace(/\/$/, "") === origin &&
    env.TUVENAA_NETLIFY_PRODUCTION === "true" &&
    env.TUVENAA_PAYSTACK_LIVE_ENABLED === "true" &&
    env.TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED === "false" &&
    env.TUVENAA_PAYSTACK_TEST_ENABLED !== "true", "Expected production with public checkout closed");
  const project = env.TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF;
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.PAYSTACK_LIVE_SECRET_KEY?.trim();
  const signingSecret = env.PAYSTACK_LIVE_WEBHOOK_SECRET?.trim();
  const serviceKey = env.SUPABASE_SECRET_KEY?.trim();
  requireCheck(/^[a-z]{20}$/.test(project ?? "") && project === env.TUVENAA_PAYSTACK_LIVE_PROJECT_REF &&
    url === `https://${project}.supabase.co` && /^sb_secret_[A-Za-z0-9_-]+$/.test(serviceKey ?? ""),
    "Expected the pinned production Supabase project and server key");
  requireCheck(/^(?:sk|rk)_live_[A-Za-z0-9]+$/.test(key ?? "") &&
    (signingSecret ? /^whsec_[A-Za-z0-9_-]+$/.test(signingSecret) : key?.startsWith("sk_live_")),
    "Expected live Paystack credentials compatible with webhook signing");

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: request },
  });
  const { data, error } = await db.rpc("live_membership_checkout_open");
  requireCheck(!error && data === false, "Production Supabase authorization or closed checkout check failed");
  console.log("Paystack preflight: production Supabase key accepted and database checkout closed");

  const paystack = (path, method = "GET") => request("https://api.paystack.co" + path, {
    method, headers: { Authorization: `Bearer ${key}` },
  });
  const transactions = await paystack("/transaction?perPage=1");
  requireCheck(transactions.ok && (await transactions.json())?.status === true,
    `Live Paystack read-only credential check failed (HTTP ${transactions.status})`);
  console.log("Paystack preflight: Live API key accepted");

  const body = '{"event":"ping"}';
  const timestamp = Math.floor(Date.now() / 1000);
  const digest = createHmac("sha512", signingSecret || key)
    .update(signingSecret ? `${timestamp}.${body}` : body).digest("hex");
  const signature = signingSecret
    ? { "paystack-signature": `t=${timestamp},v1=whk_probe:${digest}` }
    : { "x-paystack-signature": digest };
  const probe = (payload, headers) => request(webhook, {
    method: "POST", body: payload, headers: { "content-type": "application/json", ...headers },
  });
  const [unsigned, tampered, signed] = await Promise.all([
    probe(body), probe(body + " ", signature), probe(body, signature),
  ]);
  requireCheck(unsigned.status === 401 && tampered.status === 401 && signed.status === 200,
    `Hosted signature checks failed (unsigned ${unsigned.status}, tampered ${tampered.status}, signed ${signed.status})`);
  console.log("Paystack preflight: hosted webhook rejected unsigned and tampered pings and accepted a signed ping");

  const listing = await paystack(endpoints);
  const list = listing.ok ? await listing.json() : null;
  const matches = Array.isArray(list?.data)
    ? list.data.filter((row) => row?.enabled === true && row.webhook_url === webhook) : [];
  if (matches.length !== 1 || list?.meta?.next || !/^WHK_[A-Za-z0-9_-]+$/.test(matches[0].webhook_url_code)) {
    console.log(`Paystack preflight: provider-signed ping unavailable for this endpoint (listing HTTP ${listing.status})`);
    return;
  }
  const result = await paystack(`${endpoints}/${matches[0].webhook_url_code}/ping`, "POST");
  const ping = result.ok ? await result.json() : null;
  requireCheck(ping?.data?.ok === true && ping.data.http_status === 200,
    `Paystack provider ping was not confirmed (API HTTP ${result.status})`);
  console.log("Paystack preflight: provider-signed ping reached production and received HTTP 200");
}

if (env.TUVENAA_PAYSTACK_LIVE_PREFLIGHT === "true") {
  // Print only fixed diagnostics. Request errors can contain request details.
  await check().catch((error) => {
    console.error("Paystack preflight:", error instanceof PreflightError ? error.message : "Request failed");
    process.exitCode = 1;
  });
}
