import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Real application code with mocked platform/auth boundaries; no secrets or network.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const project = "abcdefghijabcdefghij";
const customer = { user_id: "12345678-1234-1234-1234-123456789012", role: "customer", membership: "free", membership_suspended_at: null };

function fixture(changes = {}) {
  const events = [];
  const env = {
    VERCEL_ENV: "production",
    TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: project,
    TUVENAA_MANUAL_TRANSFER_ENABLED: "true",
    TUVENAA_MANUAL_TRANSFER_BANK_NAME: "Kuda",
    TUVENAA_MANUAL_TRANSFER_ACCOUNT_NUMBER: "0123456789",
    TUVENAA_MANUAL_TRANSFER_ACCOUNT_NAME: "Fixture Business",
    ...changes.env,
  };
  const supabase = { rpc: async (name, args) => {
    events.push({ name, args });
    if (name === "confirm_manual_membership_transfer") return changes.confirmResult ?? { data: { activated_at: "2026-11-30" }, error: null };
    return changes.dbResult ?? { data: true, error: null };
  } };
  const mocks = {
    "server-only": {},
    "next/headers": { headers: async () => new Headers({ host: changes.host ?? "tuvenaa.example" }) },
    "@/lib/supabase/server-config": {
      developmentProject: "rqvcjmnprolbeqrsdjec",
      getAuthSettings: () => changes.settings ?? { secure: true, origin: "https://tuvenaa.example", url: `https://${project}.supabase.co` },
    },
    "@/lib/activity-api": {
      validActivityOrigin: () => !changes.badOrigin,
      activityApiAccess: async (required) => {
        assert.equal(required, "administrator");
        return changes.denied ? { response: Response.json({}, { status: 403 }) } : { supabase };
      },
      activityResponse: (value, status = 200) => Response.json(value, { status }),
      readActivityJson: async (request) => request.json().catch(() => null),
    },
  };
  const modules = new Map();
  function load(path) {
    const full = resolve(root, path);
    if (modules.has(full)) return modules.get(full);
    const code = ts.transpileModule(readFileSync(full, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    function importModule(name) {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load(`src/${name.slice(2)}.ts`);
      if (name.startsWith(".")) return load(resolve(dirname(full), `${name}.ts`));
      return require(name);
    }
    new Function("require", "exports", "process", code)(importModule, exports, { env });
    modules.set(full, exports);
    return exports;
  }
  return { service: load("src/lib/payments/manual-transfer.ts"), route: load("src/app/api/admin/memberships/manual-transfer/route.ts"), supabase, events };
}

test("manual checkout uses the existing membership price and Telegram configuration", async () => {
  const f = fixture({ env: { TUVENAA_TELEGRAM_URL: "https://t.me/FixtureSupport" } });
  const details = await f.service.manualTransferForCustomer(f.supabase, customer);
  assert.deepEqual(details, { bankName: "Kuda", accountNumber: "0123456789", accountName: "Fixture Business", amountKobo: 650000, supportUrl: "https://t.me/FixtureSupport" });
  assert.deepEqual(f.events, [{ name: "manual_membership_transfer_available", args: { p_customer: customer.user_id } }]);
});

test("manual checkout stays unavailable when not armed, in Preview, in test mode, with invalid details or an invalid support URL", async () => {
  for (const env of [
    { TUVENAA_MANUAL_TRANSFER_ENABLED: "false" },
    { VERCEL_ENV: "preview" },
    { VERCEL_ENV: undefined, SITE_ID: "netlify-site-fixture", CONTEXT: "production" },
    { VERCEL_ENV: undefined, SITE_ID: "netlify-site-fixture", TUVENAA_NETLIFY_PRODUCTION: "true", TUVENAA_MANUAL_TRANSFER_ENABLED: "false" },
    { TUVENAA_PAYSTACK_TEST_ENABLED: "true" },
    { TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF: "rqvcjmnprolbeqrsdjec" },
    { TUVENAA_MANUAL_TRANSFER_ACCOUNT_NUMBER: "invalid" },
    { TUVENAA_MANUAL_TRANSFER_ACCOUNT_NAME: "" },
    { TUVENAA_TELEGRAM_URL: "https://example.com/not-support" },
  ]) {
    const f = fixture({ env });
    assert.equal(await f.service.manualTransferForCustomer(f.supabase, customer), null);
    assert.deepEqual(f.events, []);
  }
});

test("manual checkout fails closed for mismatched projects, non-Free accounts, and missing or disabled database functions", async () => {
  const f = fixture();
  for (const access of [
    { ...customer, membership: "premium" },
    { ...customer, role: "administrator" },
    { ...customer, membership_suspended_at: "2026-11-30" },
  ]) assert.equal(await f.service.manualTransferForCustomer(f.supabase, access), null);
  for (const changes of [
    { settings: { secure: true, url: "https://other.supabase.co" } },
    { host: "tuvenaa-protected.vercel.app" },
    { dbResult: { data: false, error: null } },
    { dbResult: { data: null, error: { code: "PGRST202" } } },
  ]) {
    const f = fixture(changes);
    assert.equal(await f.service.manualTransferForCustomer(f.supabase, customer), null);
  }
});

const confirmation = { customerId: customer.user_id, bankReference: "BANK-123456", note: "Bank statement credit matched", confirmed: true };
function request(body = confirmation) {
  return new Request("https://tuvenaa.example/api/admin/memberships/manual-transfer", { method: "POST", body: JSON.stringify(body) });
}

test("manual confirmation route denies bad origin, unauthorized actors, and unconfirmed credits", async () => {
  for (const changes of [{ badOrigin: true }, { denied: true }, { host: "tuvenaa-protected.vercel.app" }, { dbResult: { data: false } }]) {
    const f = fixture(changes);
    assert.equal((await f.route.POST(request())).status, 403);
    assert.equal(f.events.some(e => e.name === "confirm_manual_membership_transfer"), false);
  }
  for (const body of [{ ...confirmation, confirmed: false }, { ...confirmation, bankReference: "x" }, { ...confirmation, customerId: "invalid" }]) {
    const f = fixture();
    assert.equal((await f.route.POST(request(body))).status, 400);
    assert.equal(f.events.some(e => e.name === "confirm_manual_membership_transfer"), false);
  }
});

test("manual confirmation invokes only the dedicated admin RPC; duplicate and unresolved payments are rejected", async () => {
  const f = fixture();
  assert.equal((await f.route.POST(request())).status, 200);
  assert.deepEqual(f.events.map(e => e.name), ["manual_membership_confirmation_open", "confirm_manual_membership_transfer"]);
  assert.deepEqual(f.events[1].args, { p_customer: customer.user_id, p_bank_reference: confirmation.bankReference, p_note: confirmation.note, p_confirmed: true });
  for (const code of ["23505", "40001"]) {
    const duplicate = fixture({ confirmResult: { error: { code } } });
    assert.equal((await duplicate.route.POST(request())).status, 409);
  }
});
