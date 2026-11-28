import type { AccountAccess } from "@/lib/supabase/database";

export function hasPremiumAccess(access: Pick<AccountAccess, "membership" | "membership_suspended_at">) {
  return access.membership === "premium" && !access.membership_suspended_at;
}
