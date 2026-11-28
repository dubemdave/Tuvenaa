import { getSignedInUser } from "@/lib/account/session";
import { validActivityOrigin } from "@/lib/activity-api";
import { checkoutPath, checkoutReturnPath } from "@/lib/payments/model";
import { paymentSettings, startCheckout } from "@/lib/payments/server";

function destination(path: string) {
  return new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

export async function POST(request: Request) {
  if (!validActivityOrigin(request)) return new Response(null, { status: 403 });
  const identity = await getSignedInUser();
  if (!identity) return destination("/login?reason=session-required");
  const settings = paymentSettings();
  if (!settings) return destination(`${checkoutPath}?notice=unavailable`);
  const result = await startCheckout(settings, identity.user.id);
  if (result.kind === "checkout") return destination(result.url);
  if (result.kind === "waiting") return destination(checkoutReturnPath(result.reference));
  return destination(`${checkoutPath}?notice=unavailable`);
}
