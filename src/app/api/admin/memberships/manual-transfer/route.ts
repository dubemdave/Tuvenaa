import { activityApiAccess, activityResponse, readActivityJson, validActivityOrigin } from "@/lib/activity-api";
import { isObject, isUuid } from "@/lib/activity-workflow";
import { manualTransferForAdministrator } from "@/lib/payments/manual-transfer";

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return activityResponse({ error: "The request origin is unavailable." }, 403);
  const access = await activityApiAccess("administrator");
  if (access.response) return access.response;
  if (!(await manualTransferForAdministrator(access.supabase))) {
    return activityResponse({ error: "Manual payment confirmation is unavailable." }, 403);
  }
  const input = await readActivityJson(request, 5000);
  if (!isObject(input) || !isUuid(input.customerId) || input.confirmed !== true ||
      typeof input.bankReference !== "string" || !/^[A-Za-z0-9._/-]{6,120}$/.test(input.bankReference.trim()) ||
      typeof input.note !== "string" || input.note.trim().length < 5 || input.note.trim().length > 300) {
    return activityResponse({ error: "Confirm the exact received amount and provide the bank transaction reference and a 5–300 character note." }, 400);
  }
  const { data, error } = await access.supabase.rpc("confirm_manual_membership_transfer", {
    p_customer: input.customerId, p_bank_reference: input.bankReference.trim(), p_note: input.note.trim(), p_confirmed: true,
  });
  if (!error) return activityResponse(data);
  if (error.code === "23505") return activityResponse({ error: "This bank reference has already been used. Do not activate another account with the same transfer." }, 409);
  if (error.code === "40001") return activityResponse({ error: "Membership changed or a Paystack payment is still unresolved. Check the customer's payment and membership history before proceeding." }, 409);
  if (error.code === "42501") return activityResponse({ error: "Manual activation is unavailable for this account." }, 403);
  if (error.code === "P0002") return activityResponse({ error: "Customer not found." }, 404);
  return activityResponse({ error: "The confirmation could not be saved. Check the membership history before trying again." }, 503);
}
