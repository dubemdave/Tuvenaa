import type { Metadata } from "next";
import { membershipLabel, PortalHeading } from "@/components/portal-content";
import { ProfileForm } from "@/components/profile-form";
import { requireAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { profile, user, access, testPremium } = await requireAccount();
  const created = new Intl.DateTimeFormat("en-NG", { dateStyle: "long", timeZone: "Africa/Lagos" }).format(new Date(user.created_at));

  return (
    <>
      <PortalHeading title="Your profile.">Update your name, username and contact number.</PortalHeading>
      <div className="portal-profile">
        <section className="portal-panel" aria-labelledby="personal-title">
          <h2 id="personal-title">Personal information</h2>
          <ProfileForm profile={{ full_name: profile.full_name, username: profile.username, phone: profile.phone }} />
        </section>
        <section className="portal-panel" aria-labelledby="account-title">
          <h2 id="account-title">Account details</h2>
          <dl className="portal-details">
            <div><dt>Email address</dt><dd>{user.email}</dd></div>
            <div><dt>Account created</dt><dd><time dateTime={user.created_at}>{created}</time></dd></div>
            <div><dt>Membership</dt><dd>{membershipLabel(access.membership, Boolean(access.membership_suspended_at), testPremium)}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
