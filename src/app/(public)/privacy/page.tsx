import type { Metadata } from "next";
import Link from "next/link";
import { policyVersion } from "@/lib/account/validation";
import "../policies.css";

export const metadata: Metadata = { title: "Privacy Notice" };

export default function PrivacyPage() {
  return (
    <main id="main" tabIndex={-1} className="shell policy-page">
      <h1>Privacy Notice</h1>
      <p className="policy-version">Development version · <time dateTime={policyVersion}>27 November 2026</time></p>
      <h2>Information used by Tuvenaa</h2>
      <p>Registration asks for your name, username, email address and contact number. Tuvenaa records the version and time of your terms and privacy acceptance, and stores membership and activity progress associated with your account.</p>
      <h2>Authentication and your profile</h2>
      <p>Supabase provides authentication and database hosting. The authentication service handles your password, email verification and password recovery. Tuvenaa uses session cookies to keep you signed in. Your profile lets you view account details and update your name, username and contact number.</p>
      <h2>Membership checkout</h2>
      <p>Paystack hosts Premium checkout when it is available. Tuvenaa records the payment reference, amount, currency, status and timestamps against the customer account. Card numbers are entered on Paystack’s checkout page.</p>
      <h2>Privacy questions</h2>
      <p>Use the <Link href="/#support">Tuvenaa support section</Link> for questions about your information.</p>
    </main>
  );
}
