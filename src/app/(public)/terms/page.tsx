import type { Metadata } from "next";
import Link from "next/link";
import { policyVersion } from "@/lib/account/validation";
import "../policies.css";

export const metadata: Metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <main id="main" tabIndex={-1} className="shell policy-page">
      <h1>Terms of Use</h1>
      <p className="policy-version">Development version · <time dateTime={policyVersion}>27 November 2026</time></p>
      <h2>Your Tuvenaa account</h2>
      <p>Tuvenaa provides a digital activities platform. Keep your sign-in details private, use your own account and provide accurate registration information. A parent or guardian should oversee children’s participation.</p>
      <h2>Membership and TunePoints</h2>
      <p>Accounts start with Free membership. The Premium fee is a one-time ₦6,500 payment. Premium access applies to eligible activities when available. Individual services have separate fees shown on the <Link href="/#activities">activity cards</Link>. Individual service bookings and payments are unavailable. TunePoints are virtual, have no monetary value and cannot be withdrawn or exchanged for cash.</p>
      <h2>Use of the platform</h2>
      <p>Respect other users and only access accounts and features you are authorized to use. Follow the instructions for each activity you submit.</p>
      <p>See the <Link href="/privacy">Privacy Notice</Link> or the <Link href="/#support">support section</Link>.</p>
    </main>
  );
}
