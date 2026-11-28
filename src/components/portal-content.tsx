import { Check, Gem, Sparkles } from "lucide-react";
import Link from "next/link";
import { serviceFeeDisclosure } from "@/lib/activities";
import { membership } from "@/lib/site-content";
import type { MembershipStatus } from "@/lib/supabase/database";

export function membershipLabel(status: MembershipStatus, suspended = false, testPremium = false) {
  if (status === "free") return "Free";
  if (testPremium) return suspended ? "Test Premium suspended" : "Test Premium";
  return suspended ? "Premium suspended" : "Premium";
}

export function PortalHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="portal-heading"><h1>{title}</h1>{children && <p>{children}</p>}</div>;
}

export function TunePointsNotice({ compact = false }: { compact?: boolean }) {
  return (
    <aside className="portal-note" aria-label="About TunePoints">
      <Sparkles size={19} aria-hidden="true" />
      <p>{compact ? "Virtual points · No cash value or withdrawals." : "TunePoints are virtual. They have no monetary value and cannot be withdrawn or exchanged for cash."}</p>
    </aside>
  );
}

export function PortalMembership({ current, suspended = false, overview = false, testPremium = false }: {
  current: MembershipStatus; suspended?: boolean; overview?: boolean; testPremium?: boolean;
}) {
  return (
    <section className="portal-panel portal-plan" aria-labelledby="portal-plan-title">
      <div>
        <span className="category-icon violet"><Gem size={21} aria-hidden="true" /></span>
        <h2 id="portal-plan-title">Tuvenaa Premium</h2>
        <p className="portal-plan-price"><strong>{membership.formattedPrice}</strong> <span>one-time fee</span></p>
      </div>
      <div>
        <p className="portal-muted">Current membership <strong className="portal-member-label">{membershipLabel(current, suspended, testPremium)}</strong></p>
        {suspended && <p className="portal-muted">Contact support about restoring access to your existing membership.</p>}
        <ul>
          {membership.benefits.map((benefit) => <li key={benefit}><Check size={17} aria-hidden="true" />{benefit}</li>)}
        </ul>
        <p className="membership-service-note">{serviceFeeDisclosure} <Link href="/dashboard/activities">View service fees</Link></p>
        {overview ? (
          <Link className="button button-primary" href="/dashboard/membership">{current === "free" ? "Upgrade membership" : "View membership"}</Link>
        ) : current === "free" && !suspended ? (
          <Link className="button button-primary" href="/dashboard/membership/checkout">View checkout</Link>
        ) : null}
      </div>
    </section>
  );
}
