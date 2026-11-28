import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminActivityActions } from "@/components/admin-activity-actions";
import { AdminActivityEditor } from "@/components/admin-activity-editor";
import { AdminHeading, AdminNotice } from "@/components/admin-display";
import { requireAdministrator } from "@/lib/account/session";
import { isUuid } from "@/lib/activity-workflow";

export const metadata: Metadata = { title: "Activity Editor" };

export default async function AdminActivityPage({ params }: { params: Promise<{ activity: string }> }) {
  const { supabase } = await requireAdministrator();
  const { activity } = await params;
  if (!isUuid(activity)) notFound();
  const { data, error } = await supabase.rpc("get_activity_admin_draft", { p_activity: activity });
  if (error?.code === "P0002") notFound();
  if (error || !data) return <AdminNotice error>The activity draft could not be loaded.</AdminNotice>;
  return (
    <>
      <Link href="/admin/activities" className="admin-back-link">Back to activities</Link>
      <AdminHeading title={data.title} description={data.archived_at ? "Archived activity record." : "Edit the saved activity or review its customer preview."} />
      <AdminActivityActions id={activity} published={data.published} archived={Boolean(data.archived_at)} />
      <AdminActivityEditor key={`${data.revision}:${data.archived_at ?? ""}`} initial={data} />
    </>
  );
}
