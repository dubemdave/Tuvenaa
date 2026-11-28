import type { Metadata } from "next";
import Link from "next/link";
import { AdminActivityEditor } from "@/components/admin-activity-editor";
import { AdminHeading } from "@/components/admin-display";
import { requireAdministrator } from "@/lib/account/session";

export const metadata: Metadata = { title: "Create Activity" };

export default async function NewActivityPage() {
  await requireAdministrator();
  return (
    <>
      <Link href="/admin/activities" className="admin-back-link">Back to activities</Link>
      <AdminHeading title="Create activity" description="Prepare an authorized draft for review before publication." />
      <AdminActivityEditor />
    </>
  );
}
