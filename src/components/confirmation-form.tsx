import type { ConfirmationType } from "@/lib/account/validation";

export function ConfirmationForm({ tokenHash, type }: { tokenHash: string; type: ConfirmationType }) {
  return (
    <form action="/auth/confirm/verify" method="post" className="auth-form">
      <input type="hidden" name="tokenHash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <button type="submit" className="button button-primary w-full">
        {type === "signup" ? "Confirm email" : "Continue to password reset"}
      </button>
    </form>
  );
}
