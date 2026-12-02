import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Compile the server modules in memory and replace only their external boundaries.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const optIn = "abcdefghijabcdefghij";
const developmentProject = "rqvcjmnprolbeqrsdjec";
const site = "http://127.0.0.1:3000";
const key = "sk_test_fixture";
const signingSecret = "whsec_fixture";
const payment = {
  reference: "TVN-T-0123456789abcdef0123456789abcdef",
  user_id: "12345678-1234-1234-1234-123456789012",
  customer_email: "customer@example.test",
  amount_kobo: 650000,
  currency: "NGN",
  status: "pending",
  checkout_url: "https://checkout.paystack.com/example_code",
};
const paystackRecord = {
  status: "success",
  domain: "test",
  reference: payment.reference,
  amount: 650000,
  currency: "NGN",
  customer: { email: payment.customer_email },
  metadata: { tuvenaa_user_id: payment.user_id, purpose: "tuvenaa_test_premium_membership" },
};

function fixture(fetch, changes = {}) {
  const modules = new Map();
  const events = [];
  const tables = [];
  const db = {
    rpc: async (name, args) => {
      events.push([name, args]);
      if (name === "live_membership_checkout_open") return { data: changes.checkoutOpen ?? true };
      if (name === "reserve_test_membership_payment") {
        return { data: { payment: { ...payment, checkout_url: null }, initialize: true } };
      }
      if (name === "record_test_membership_checkout") return { data: true };
      return changes.databaseError ? { error: {} } : { data: args.p_state };
    },
    from: (name) => (tables.push(name), {
      select: () => ({ eq: () => ({ maybeSingle: async () => changes.lookupError ? { error: {} } : { data: changes.row ?? payment } }) }),
    }),
  };
  const environment = {
    TUVENAA_PAYSTACK_TEST_ENABLED: "true",
    TUVENAA_PAYSTACK_TEST_PROJECT_REF: optIn,
    PAYSTACK_TEST_SECRET_KEY: key,
    PAYSTACK_TEST_WEBHOOK_SECRET: signingSecret,
    SUPABASE_SECRET_KEY: "sb_secret_fixture",
    ...changes.environment,
  };
  const mocks = {
    "server-only": {},
    "@supabase/supabase-js": { createClient: () => db },
    "@/lib/supabase/server-config": {
      developmentProject,
      getAuthSettings: () => changes.auth ?? ({ url: `https://${optIn}.supabase.co`, origin: site }),
    },
    "@/lib/account/session": { getSignedInUser: async () => changes.user ?? null },
  };

  function load(path) {
    const fullPath = resolve(root, path);
    if (modules.has(fullPath)) return modules.get(fullPath);
    const code = ts.transpileModule(readFileSync(fullPath, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const compiled = {};
    const importModule = (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load(`src/${name.slice(2)}.ts`);
      if (name.startsWith(".")) return load(resolve(dirname(fullPath), `${name}.ts`));
      return require(name);
    };
    new Function("require", "exports", "fetch", "process", code)(importModule, compiled, fetch, { env: environment });
    modules.set(fullPath, compiled);
    return compiled;
  }

  return { events, load, tables };
}

function jsonResponse(data) {
  return Response.json({ status: true, data });
}

function webhookHeaders(raw, time = Math.floor(Date.now() / 1000)) {
  const digest = createHmac("sha512", signingSecret).update(`${time}.`).update(raw).digest("hex");
  return { "paystack-signature": `t=${time},v1=whk_previous:${"0".repeat(128)},v1=whk_fixture:${digest}` };
}

const liveProject = "zyxwvutsrqzyxwvutsrq";

test("Vercel production authentication requires the designated non-development project and HTTPS", () => {
  const environment = {
    VERCEL_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: `https://${liveProject}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    TUVENAA_SITE_URL: "https://tuvenaa.com",
    TUVENAA_RECOVERY_SECRET: "1".repeat(64),
  };
  const authFor = (overrides) => fixture(null, { environment: { ...environment, ...overrides } })
    .load("src/lib/supabase/server-config.ts").getAuthSettings();

  assert.equal(authFor({}), null);
  assert.equal(authFor({ TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: optIn }), null);
  assert.equal(authFor({
    TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: developmentProject,
    NEXT_PUBLIC_SUPABASE_URL: `https://${developmentProject}.supabase.co`,
  }), null);
  assert.equal(authFor({ TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: liveProject, TUVENAA_SITE_URL: site }), null);
  assert.equal(authFor({ TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: liveProject })?.origin, "https://tuvenaa.com");
  assert.equal(authFor({ VERCEL_ENV: "preview" })?.origin, "https://tuvenaa.com");
});

test("Netlify account routes require an explicit production context and the designated HTTPS project", () => {
  const environment = {
    SITE_ID: "netlify-site-fixture",
    TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: liveProject,
    NEXT_PUBLIC_SUPABASE_URL: `https://${liveProject}.supabase.co`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    TUVENAA_SITE_URL: "https://tuvenaa.com",
    TUVENAA_RECOVERY_SECRET: "1".repeat(64),
  };
  const authFor = (overrides) => fixture(null, { environment: { ...environment, ...overrides } })
    .load("src/lib/supabase/server-config.ts").getAuthSettings();

  assert.equal(authFor({}), null);
  assert.equal(authFor({ TUVENAA_NETLIFY_PRODUCTION: "true", TUVENAA_SITE_URL: site }), null);
  assert.equal(authFor({
    TUVENAA_NETLIFY_PRODUCTION: "true",
    NEXT_PUBLIC_SUPABASE_URL: `https://${developmentProject}.supabase.co`,
  }), null);
  assert.equal(authFor({ TUVENAA_NETLIFY_PRODUCTION: "true" })?.origin, "https://tuvenaa.com");
});

const liveAuth = { url: `https://${liveProject}.supabase.co`, origin: "https://tuvenaa.example.test", secure: true };
const liveEnvironment = {
  VERCEL_ENV: "production",
  TUVENAA_PAYSTACK_TEST_ENABLED: "false",
  TUVENAA_PAYSTACK_LIVE_ENABLED: "true",
  TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED: "true",
  TUVENAA_PAYSTACK_LIVE_PROJECT_REF: liveProject,
  PAYSTACK_LIVE_SECRET_KEY: "sk_live_fixture",
  PAYSTACK_LIVE_WEBHOOK_SECRET: signingSecret,
};

test("Netlify production selects the live ledger with all payment switches still closed by default", () => {
  const { load } = fixture(null, {
    auth: liveAuth,
    environment: {
      ...liveEnvironment,
      VERCEL_ENV: undefined,
      SITE_ID: "netlify-site-fixture",
      TUVENAA_NETLIFY_PRODUCTION: "true",
      TUVENAA_PAYSTACK_LIVE_ENABLED: "false",
      TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED: "false",
    },
  });
  const payments = load("src/lib/payments/server.ts");
  assert.equal(payments.paymentHistoryMode(), "live");
  assert.equal(payments.paymentSettings(), null);
});

test("deployed signup is closed by default and the local controlled flow remains available", () => {
  const path = "src/lib/supabase/server-config.ts";
  assert.equal(fixture().load(path).registrationEnabled(liveAuth), false);
  assert.equal(fixture().load(path).registrationEnabled({ origin: site }), true);
  assert.equal(fixture(undefined, { environment: { TUVENAA_SIGNUP_ENABLED: "true" } }).load(path).registrationEnabled(liveAuth), true);
});

test("live settings require production HTTPS, explicit opt-ins, and an isolated database", async () => {
  for (const [environment, auth] of [
    [{ VERCEL_ENV: "preview" }, liveAuth],
    [{ TUVENAA_PAYSTACK_LIVE_ENABLED: "false" }, liveAuth],
    [{ TUVENAA_PAYSTACK_TEST_ENABLED: "true" }, liveAuth],
    [{ PAYSTACK_LIVE_SECRET_KEY: key }, liveAuth],
    [{}, { ...liveAuth, secure: false }],
    [{}, { ...liveAuth, url: `https://${optIn}.supabase.co` }],
    [{ TUVENAA_PAYSTACK_LIVE_PROJECT_REF: "rqvcjmnprolbeqrsdjec" }, { ...liveAuth, url: "https://rqvcjmnprolbeqrsdjec.supabase.co" }],
  ]) {
    const { load } = fixture(undefined, { auth, environment: { ...liveEnvironment, ...environment } });
    assert.equal(load("src/lib/payments/server.ts").paymentSettings(), null);
  }
  for (const configuration of [{ checkoutOpen: false }, { environment: { TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED: "false" } }]) {
    const { load } = fixture(undefined, { ...configuration, auth: liveAuth, environment: { ...liveEnvironment, ...configuration.environment } });
    const server = load("src/lib/payments/server.ts");
    assert.equal(server.paymentSettings().mode, "live");
    assert.equal(await server.canStartCheckout(server.paymentSettings()), false);
  }
});

test("live webhook uses only the production ledger and rejects a test-mode verification", async () => {
  const reference = payment.reference.replace("TVN-T-", "TVN-L-");
  const row = { ...payment, reference };
  const raw = JSON.stringify({ event: "charge.success", data: { reference } });
  for (const domain of ["test", "live"]) {
    const { load, tables, events } = fixture(async (url, options) => {
      assert.equal(url, `https://api.paystack.co/transaction/verify/${reference}`);
      assert.equal(options.headers.Authorization, "Bearer sk_live_fixture");
      return jsonResponse({
        ...paystackRecord, reference, domain,
        metadata: { ...paystackRecord.metadata, purpose: "tuvenaa_live_premium_membership" },
      });
    }, { auth: liveAuth, environment: liveEnvironment, row });
    const { POST } = load("src/app/api/paystack/webhook/route.ts");
    const webhookRequest = new Request(`${liveAuth.origin}/api/paystack/webhook`, { method: "POST", headers: webhookHeaders(raw), body: raw });
    assert.equal((await POST(webhookRequest)).status, 200);
    assert.deepEqual(tables, ["membership_live_payments"]);
    assert.equal(events[0][0], "record_live_membership_result");
    assert.equal(events[0][1].p_state, domain === "live" ? "successful" : "verification_pending");
    assert.equal(events[0][1].p_domain, domain === "live" ? "live" : undefined);
  }
});

test("restricted live credentials require dedicated webhook signing and keep checkout closed", async () => {
  const restrictedKey = "rk_live_fixture";
  const reference = payment.reference.replace("TVN-T-", "TVN-L-");
  const raw = JSON.stringify({ event: "charge.success", data: { reference } });
  const closedEnvironment = {
    ...liveEnvironment, PAYSTACK_LIVE_SECRET_KEY: restrictedKey, TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED: "false",
  };
  const { load } = fixture(async (url, options) => {
    assert.equal(url, `https://api.paystack.co/transaction/verify/${reference}`);
    assert.equal(options.headers.Authorization, `Bearer ${restrictedKey}`);
    return jsonResponse({
      ...paystackRecord, reference, domain: "live",
      metadata: { ...paystackRecord.metadata, purpose: "tuvenaa_live_premium_membership" },
    });
  }, { auth: liveAuth, environment: closedEnvironment, row: { ...payment, reference } });
  const server = load("src/lib/payments/server.ts");
  assert.equal(await server.canStartCheckout(server.paymentSettings()), false);
  const endpoint = load("src/app/api/paystack/webhook/route.ts");
  const request = (headers) => new Request(`${liveAuth.origin}/api/paystack/webhook`, { method: "POST", headers, body: raw });
  assert.equal((await endpoint.POST(request({
    "x-paystack-signature": createHmac("sha512", restrictedKey).update(raw).digest("hex"),
  }))).status, 401);
  assert.equal((await endpoint.POST(request(webhookHeaders(raw)))).status, 200);

  const missingSecret = fixture(undefined, {
    auth: liveAuth, environment: { ...closedEnvironment, PAYSTACK_LIVE_WEBHOOK_SECRET: "" },
  });
  assert.equal(missingSecret.load("src/lib/payments/server.ts").paymentSettings(), null);
});

test("payment returns accept agreeing Paystack references and reject conflicting or wrong-mode values", () => {
  const { load } = fixture(async () => { throw new Error("No network call expected"); });
  const { livePaymentReferencePattern, paymentReferencePattern, readPaymentReference } = load("src/lib/payments/model.ts");
  const reference = payment.reference;
  assert.equal(readPaymentReference({ reference: [reference, reference], trxref: reference }, paymentReferencePattern), reference);
  assert.equal(readPaymentReference({ reference, trxref: [reference, reference] }, paymentReferencePattern), reference);
  assert.equal(readPaymentReference({ trxref: reference }, paymentReferencePattern), reference);
  assert.equal(readPaymentReference({ reference: [reference, ""] }, paymentReferencePattern), null);
  assert.equal(readPaymentReference({ reference, trxref: reference.replace(/f$/, "e") }, paymentReferencePattern), null);
  assert.equal(readPaymentReference({ reference }, livePaymentReferencePattern), null);
  assert.equal(readPaymentReference({}, paymentReferencePattern), null);
});

test("initialization uses the authenticated account, fixed fee and official checkout origin", async () => {
  let calls = 0;
  const { load, events } = fixture(async (address, options) => {
    calls++;
    assert.equal(address, "https://api.paystack.co/transaction/initialize");
    assert.equal(options.headers.Authorization, `Bearer ${key}`);
    assert.equal(options.redirect, "error");
    const body = JSON.parse(options.body);
    assert.equal(body.email, payment.customer_email);
    assert.equal(body.amount, 650000);
    assert.equal(body.currency, "NGN");
    assert.equal(body.reference, payment.reference);
    assert.equal(body.callback_url, `${site}/dashboard/membership/checkout/return`);
    const metadata = JSON.parse(body.metadata);
    assert.equal(metadata.tuvenaa_user_id, payment.user_id);
    assert.equal(new URL(metadata.cancel_action).searchParams.get("cancelled"), "1");
    assert.equal(new URL(metadata.cancel_action).searchParams.get("reference"), payment.reference);
    return jsonResponse({ reference: payment.reference, authorization_url: payment.checkout_url });
  }, { user: { user: { id: payment.user_id } } });
  const route = load("src/app/dashboard/membership/checkout/start/route.ts");
  const result = await route.POST(new Request(`${site}/dashboard/membership/checkout/start`, {
    method: "POST", headers: { origin: site }, body: "amount=1&customer=other",
  }));
  assert.equal(result.status, 303);
  assert.equal(result.headers.get("location"), payment.checkout_url);
  assert.equal(calls, 1);
  assert.equal(events[0][1].p_user, payment.user_id);
});

test("unsafe checkout URL, live key, wrong project and production are rejected", async () => {
  const { load } = fixture(async () => jsonResponse({ reference: payment.reference, authorization_url: "https://checkout.paystack.com.example.test/path" }));
  const service = load("src/lib/payments/server.ts");
  assert.equal((await service.startCheckout(service.paymentTestSettings(), payment.user_id)).kind, "waiting");
  for (const environment of [
    { PAYSTACK_TEST_SECRET_KEY: "sk_live_fixture" },
    { TUVENAA_PAYSTACK_TEST_PROJECT_REF: "zyxwvutsrqzyxwvutsrq" },
    { VERCEL_ENV: "production" },
    { TUVENAA_PAYSTACK_TEST_ENABLED: "false" },
  ]) {
    const service = fixture(undefined, { environment }).load("src/lib/payments/server.ts");
    assert.equal(service.paymentTestSettings(), null);
  }
});

test("checkout rejects cross-origin requests and requires a signed-in customer", async () => {
  const { load, events } = fixture(() => { assert.fail("no provider request permitted"); });
  const route = load("src/app/dashboard/membership/checkout/start/route.ts");
  const request = (origin) => new Request(`${site}/dashboard/membership/checkout/start`, { method: "POST", headers: { origin } });
  assert.equal((await route.POST(request("http://localhost:3000"))).status, 403);
  const response = await route.POST(request(site));
  assert.equal(response.status, 303);
  assert.match(response.headers.get("location"), /^\/login/);
  assert.equal(events.length, 0);
});

test("verification maps successful, failed, cancelled and inconclusive results safely", async () => {
  const outcomes = [
    [paystackRecord, false, "successful"],
    [{ ...paystackRecord, status: "failed" }, false, "failed"],
    [{ ...paystackRecord, status: "abandoned" }, false, "cancelled"],
    [{ ...paystackRecord, status: "ongoing" }, true, "cancelled"],
    [{ ...paystackRecord, status: "pending" }, false, "verification_pending"],
    [{ ...paystackRecord, amount: 1 }, false, "verification_pending"],
    [{ ...paystackRecord, currency: "USD" }, false, "verification_pending"],
    [{ ...paystackRecord, domain: "live" }, false, "verification_pending"],
    [{ ...paystackRecord, reference: "another" }, false, "verification_pending"],
    [{ ...paystackRecord, customer: { email: "other@example.test" } }, false, "verification_pending"],
    [{ ...paystackRecord, metadata: { ...paystackRecord.metadata, tuvenaa_user_id: "another" } }, false, "verification_pending"],
    [null, false, "verification_pending"],
  ];
  for (const [value, cancelled, expected] of outcomes) {
    const { load, events } = fixture(async (address) => {
      assert.equal(address, `https://api.paystack.co/transaction/verify/${payment.reference}`);
      return value ? jsonResponse(value) : new Response(null, { status: 503 });
    });
    const service = load("src/lib/payments/server.ts");
    const result = await service.reconcilePayment(service.paymentTestSettings(), payment, cancelled);
    assert.equal(result.status, expected);
    assert.equal(events[0][1].p_state, expected);
    assert.equal(events[0][1].p_user, expected === "successful" ? payment.user_id : undefined);
  }
});

test("raw signatures reject tampering, stale deliveries and legacy downgrade", () => {
  const webhook = fixture().load("src/lib/payments/paystack.ts");
  const raw = Buffer.from('{"event": "charge.success"}');
  const now = Date.now();
  const time = Math.floor(now / 1000);
  const modern = new Headers(webhookHeaders(raw, time));
  const legacy = new Headers({ "x-paystack-signature": createHmac("sha512", key).update(raw).digest("hex") });
  assert(webhook.validPaystackSignature(raw, modern, key, signingSecret, now));
  assert(!webhook.validPaystackSignature(Buffer.from('{"event":"charge.success"}'), modern, key, signingSecret, now));
  assert(!webhook.validPaystackSignature(raw, modern, key, signingSecret, now + 301000));
  assert(!webhook.validPaystackSignature(raw, modern, key, signingSecret, now - 301000));
  assert(webhook.validPaystackSignature(raw, legacy, key));
  assert(!webhook.validPaystackSignature(raw, legacy, key, signingSecret));
  legacy.set("paystack-signature", modern.get("paystack-signature"));
  assert(webhook.validPaystackSignature(raw, legacy, key));
  assert(webhook.validPaystackSignature(raw, legacy, key, signingSecret, now));
  legacy.set("paystack-signature", "broken");
  assert(!webhook.validPaystackSignature(raw, legacy, key, signingSecret, now));
  legacy.set("x-paystack-signature", "0".repeat(128));
  assert(!webhook.validPaystackSignature(raw, legacy, key));
});

test("webhook rejects invalid signatures, acknowledges duplicate success and retries an outage", async () => {
  const raw = JSON.stringify({ event: "charge.success", data: { reference: payment.reference } });
  const makeRequest = (headers) => new Request(`${site}/api/paystack/webhook`, { method: "POST", headers, body: raw });
  const valid = webhookHeaders(raw);
  const first = fixture(async () => jsonResponse(paystackRecord));
  const firstRoute = first.load("src/app/api/paystack/webhook/route.ts");
  assert.equal((await firstRoute.POST(makeRequest({}))).status, 401);
  assert.equal(first.events.length, 0);
  assert.equal((await firstRoute.POST(makeRequest(valid))).status, 200);
  assert.equal(first.events[0][1].p_state, "successful");

  const duplicate = fixture(() => assert.fail("already verified"), { row: { ...payment, status: "successful" } });
  assert.equal((await duplicate.load("src/app/api/paystack/webhook/route.ts").POST(makeRequest(valid))).status, 200);
  assert.equal(duplicate.events.length, 0);

  const outage = fixture(async () => new Response(null, { status: 503 }));
  assert.equal((await outage.load("src/app/api/paystack/webhook/route.ts").POST(makeRequest(valid))).status, 503);
  assert.equal(outage.events[0][1].p_state, "verification_pending");
});
