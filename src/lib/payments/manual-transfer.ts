import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { isProductionDeployment } from "@/lib/deployment";
import { getTelegramSupportUrl } from "@/lib/support";
import { developmentProject, getAuthSettings } from "@/lib/supabase/server-config";
import type { AccountAccess, Database } from "@/lib/supabase/database";
import { membershipAmountKobo } from "./model";

export type ManualTransferDetails = {
  bankName: string;
  accountNumber: string;
  accountName: string;
  amountKobo: number;
  supportUrl: string;
};

// Real transfers must never be offered by a test project or an insecure deployment.
// The production project check is independent of the Paystack switches.
async function manualTransferProductionConfigured() {
  const auth = getAuthSettings();
  const project = process.env.TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF?.trim();
  return Boolean(auth?.secure && project && /^[a-z]{20}$/.test(project) &&
    project !== developmentProject && auth.url === `https://${project}.supabase.co` &&
    process.env.TUVENAA_PAYSTACK_TEST_ENABLED !== "true" &&
    isProductionDeployment() && (await headers()).get("host") === new URL(auth.origin).host);
}

async function manualTransferDetails(): Promise<ManualTransferDetails | null> {
  if (process.env.TUVENAA_MANUAL_TRANSFER_ENABLED !== "true" || !(await manualTransferProductionConfigured())) return null;
  const bankName = process.env.TUVENAA_MANUAL_TRANSFER_BANK_NAME?.trim();
  const accountNumber = process.env.TUVENAA_MANUAL_TRANSFER_ACCOUNT_NUMBER?.trim();
  const accountName = process.env.TUVENAA_MANUAL_TRANSFER_ACCOUNT_NAME?.trim();
  const supportUrl = getTelegramSupportUrl();
  if (!bankName || bankName.length > 80 || !accountNumber || !/^\d{10}$/.test(accountNumber) ||
      !accountName || accountName.length > 120 || !supportUrl) return null;
  return { bankName, accountNumber, accountName, amountKobo: membershipAmountKobo, supportUrl };
}

export async function manualTransferForCustomer(
  supabase: SupabaseClient<Database>,
  access: Pick<AccountAccess, "user_id" | "role" | "membership" | "membership_suspended_at">,
) {
  if (access.role !== "customer" || access.membership !== "free" || access.membership_suspended_at) return null;
  const details = await manualTransferDetails();
  if (!details) return null;
  const { data, error } = await supabase.rpc("manual_membership_transfer_available", { p_customer: access.user_id });
  return !error && data === true ? details : null;
}

export async function manualTransferForAdministrator(supabase: SupabaseClient<Database>) {
  if (!(await manualTransferProductionConfigured())) return false;
  const { data, error } = await supabase.rpc("manual_membership_confirmation_open");
  return !error && data === true;
}
