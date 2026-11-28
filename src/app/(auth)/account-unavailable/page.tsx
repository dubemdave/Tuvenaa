import type { Metadata } from "next";
import Link from "next/link";
import { SupportLink } from "@/components/support-link";
import { signOut } from "@/lib/account/actions";

export const metadata: Metadata = { title: "Account Unavailable", robots: { index: false } };

export default function AccountUnavailablePage() {
  return (
    <main id="main" tabIndex={-1} className="auth-main">
      <div className="shell auth-shell">
        <section className="auth-card auth-single" aria-labelledby="unavailable-title">
          <h1 id="unavailable-title">Your account is temporarily unavailable.</h1>
          <p className="auth-description">Try again shortly. If the problem continues, contact Tuvenaa support.</p>
          <div className="auth-links">
            <Link href="/dashboard">Try dashboard again</Link>
            <SupportLink />
          </div>
          <form action={signOut} className="auth-form">
            <button className="button button-outline" type="submit">Log out</button>
          </form>
        </section>
      </div>
    </main>
  );
}
