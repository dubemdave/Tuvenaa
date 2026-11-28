import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { ConfirmationForm } from "@/components/confirmation-form";
import { isConfirmationToken, isConfirmationType, unavailableMessage } from "@/lib/account/validation";
import { getAuthSettings } from "@/lib/supabase/server-config";

export const metadata: Metadata = {
  title: "Verify your link", robots: { index: false }, referrer: "strict-origin",
};

export default async function ConfirmationPage({ searchParams }: {
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[]; result?: string | string[] }>;
}) {
  const { token_hash: tokenHash, type, result } = await searchParams;
  const enabled = Boolean(getAuthSettings());
  const valid = result === undefined && isConfirmationToken(tokenHash) && isConfirmationType(type);
  const notice = !enabled ? unavailableMessage : result === "unavailable"
    ? "We couldn’t finish verifying this link. Try signing in or request a fresh link."
    : result === "origin"
      ? "Open the link at Tuvenaa’s configured website address and try again."
      : type === "recovery"
        ? "This recovery link is invalid, expired, or has already been used. Request a new reset link."
        : "This confirmation link is invalid, expired, or has already been used. If you already confirmed your email, sign in.";

  return (
    <main id="main" tabIndex={-1} className="auth-main">
      <div className="shell auth-shell">
        <section className="auth-card auth-single" aria-labelledby="confirm-title">
          <div className="category-icon violet"><KeyRound size={22} aria-hidden="true" /></div>
          <h1 id="confirm-title">{type === "recovery" ? "Verify your recovery link." : "Confirm your email."}</h1>
          {enabled && valid ? (
            <>
              <p className="auth-description">Continue to verify this link and secure your account.</p>
              <ConfirmationForm tokenHash={tokenHash} type={type} />
            </>
          ) : (
            <p className="auth-notice" role="status">{notice}</p>
          )}
          <div className="auth-links">
            <Link href="/login">Back to sign in</Link>
            {type === "recovery" && <Link href="/forgot-password">Request a new reset link</Link>}
          </div>
        </section>
      </div>
    </main>
  );
}
