import type { Metadata } from "next";
import { PortalCategories } from "@/components/portal-categories";
import { ActivityCatalogueSection } from "@/components/activity-catalogue";
import { PortalHeading, TunePointsNotice } from "@/components/portal-content";
import { requireAccount } from "@/lib/account/session";
import { serviceFeeDisclosure } from "@/lib/activities";
import { readActivityPage } from "@/lib/activity-queries";
import { hasPremiumAccess } from "@/lib/membership-access";

export const metadata: Metadata = { title: "Activities" };

export default async function DashboardActivitiesPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const { access, supabase } = await requireAccount();
  const page = readActivityPage((await searchParams).page);
  return (
    <>
      <PortalHeading title="Explore activities.">{serviceFeeDisclosure}</PortalHeading>
      <section className="portal-section" aria-labelledby="category-title">
        <h2 id="category-title">Five categories to explore</h2>
        <PortalCategories membership={access.membership} suspended={Boolean(access.membership_suspended_at)} />
      </section>
      {hasPremiumAccess(access) ? <ActivityCatalogueSection supabase={supabase} page={page} />
        : <p className="portal-panel">Premium members can open published activities. Select a category to learn about access.</p>}
      <TunePointsNotice compact />
    </>
  );
}
