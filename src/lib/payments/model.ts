export const membershipAmountKobo = 650_000;
export const membershipCurrency = "NGN";
export const paymentReferencePattern = /^TVN-T-[a-f0-9]{32}$/;
export const livePaymentReferencePattern = /^TVN-L-[a-f0-9]{32}$/;
export type PaymentMode = "test" | "live";

export const paymentStatusLabels = {
  pending: "Pending",
  successful: "Successful",
  failed: "Failed",
  cancelled: "Cancelled",
  verification_pending: "Verification pending",
} as const;

export type PaymentStatus = keyof typeof paymentStatusLabels;

export type MembershipPayment = {
  reference: string;
  user_id: string;
  customer_email: string;
  amount_kobo: number;
  currency: string;
  status: PaymentStatus;
  checkout_url: string | null;
  initializing_at: string;
  created_at: string;
  updated_at: string;
  verified_at: string | null;
};

export const checkoutPath = "/dashboard/membership/checkout";

export function checkoutReturnPath(reference: string, cancelled = false) {
  const query = new URLSearchParams({ reference });
  if (cancelled) query.set("cancelled", "1");
  return `${checkoutPath}/return?${query}`;
}
