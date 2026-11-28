import type { Metadata } from "next";
import { PortalHeading, PortalMembership, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Membership" };

export default async function DashboardMembershipPage() {
  const { access, testPremium } = await requireAccount();
  return (
    <>
      <PortalHeading title="Your membership.">Review your current status, the one-time Premium price and the membership benefits.</PortalHeading>
      <PortalMembership current={access.membership} suspended={Boolean(access.membership_suspended_at)} testPremium={testPremium} />
      <TunePointsNotice />
    </>
  );
}
