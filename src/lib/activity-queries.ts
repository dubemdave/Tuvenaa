import "server-only";
import type { requireAccount } from "@/lib/account/session";

const cataloguePageSize = 24;

export function readActivityPage(raw: string | string[] | undefined) {
  return typeof raw === "string" && /^[1-9][0-9]{0,4}$/.test(raw) ? Number(raw) : 1;
}

export async function loadActivityCatalogue(
  supabase: Awaited<ReturnType<typeof requireAccount>>["supabase"], page: number, category?: string,
) {
  const start = (page - 1) * cataloguePageSize;
  const query = supabase.from("activities").select("*").eq("published", true);
  if (category) query.eq("category_id", category);
  const { data, error } = await query.order("updated_at", { ascending: false })
    .order("id", { ascending: false }).range(start, start + cataloguePageSize);
  const items = data ?? [];
  return { items: items.slice(0, cataloguePageSize), hasNext: items.length > cataloguePageSize, failed: Boolean(error) };
}
