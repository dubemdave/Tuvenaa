import Link from "next/link";
import { Clapperboard, Headphones } from "lucide-react";
import { Suspense } from "react";
import { activities } from "@/lib/activities";
import { loadActivityCatalogue } from "@/lib/activity-queries";
import { activityTypeLabels, getActivityCategory } from "@/lib/activity-workflow";
import type { Activity } from "@/lib/supabase/database";

export function ActivityServiceNotice({ item }: { item: Pick<Activity, "service_payment_required" | "category_id"> }) {
  const category = getActivityCategory(item.category_id);
  return item.service_payment_required
    ? <p className="activity-availability">Separate service fee{category ? ` · ${category.fee}` : ""}. Booking and payment are unavailable.</p>
    : <p className="activity-availability">This activity is currently unavailable.</p>;
}

export function ActivityCatalogue({ items, selected, failed, page, hasNext }: {
  items: Activity[]; selected?: string; failed: boolean; page: number; hasNext: boolean;
}) {
  const path = selected ? `/dashboard/activities/${selected}` : "/dashboard/activities";
  return (
    <section className="portal-section" aria-labelledby="activity-library">
      <h2 id="activity-library">{selected === "music" ? "Listening library" : selected === "video" ? "Video library" : "Activity library"}</h2>
      <nav className="activity-filters" aria-label="Filter by activity category">
        <Link className="button button-outline" href="/dashboard/activities" aria-current={!selected ? "page" : undefined}>All categories</Link>
        {activities.map(({ id, title }) => (
          <Link key={id} className="button button-outline" href={`/dashboard/activities/${id}`} aria-current={selected === id ? "page" : undefined}>
            {title}
          </Link>
        ))}
      </nav>
      {failed ? <p className="portal-panel" role="status">The activity library could not be loaded. Try again shortly.</p>
        : items.length === 0 ? <p className="portal-panel">{page > 1 ? "No activities on this page." : `No activities are published ${selected ? "in this category" : "yet"}.`}</p>
          : <div className="activity-list">
            {items.map((item) => (
              <article key={item.id} className="portal-panel activity-list-card">
                {(item.activity_type === "audio" || item.activity_type === "video") && (
                  <div className={`activity-media-cover activity-cover-${item.activity_type}`} aria-hidden="true">
                    {item.activity_type === "audio" ? <Headphones size={28} /> : <Clapperboard size={28} />}
                  </div>
                )}
                <p className="activity-meta">{activityTypeLabels[item.activity_type]} · {item.estimated_minutes} min</p>
                <h3>{item.title}</h3>
                {item.is_demo && <p className="activity-demo">Demonstration activity</p>}
                <p>{item.description}</p>
                {item.available && !item.service_payment_required ? (
                  <p className="activity-points">Included with Premium · {item.reward_points} TP for verified completion</p>
                ) : <ActivityServiceNotice item={item} />}
                <Link className="button button-outline" href={`/dashboard/activities/${item.id}`}>
                  {item.available && !item.service_payment_required
                    ? item.activity_type === "audio" ? "Listen and try" : item.activity_type === "video" ? "Watch and try" : "Open activity"
                    : "View details"}<span className="sr-only"> {item.title}</span>
                </Link>
              </article>
            ))}
          </div>}
      {(page > 1 || hasNext) && (
        <nav className="activity-filters" aria-label="Activity catalogue pagination">
          {page > 1 && <Link className="button button-outline" href={`${path}?page=${page - 1}`}>Previous page</Link>}
          {hasNext && <Link className="button button-outline" href={`${path}?page=${page + 1}`}>Next page</Link>}
        </nav>
      )}
    </section>
  );
}

type CatalogueRequest = { supabase: Parameters<typeof loadActivityCatalogue>[0]; page: number; category?: string };

async function PublishedActivities({ supabase, page, category }: CatalogueRequest) {
  const result = await loadActivityCatalogue(supabase, page, category);
  return <ActivityCatalogue {...result} selected={category} page={page} />;
}

export function ActivityCatalogueSection(props: CatalogueRequest) {
  return (
    <Suspense fallback={<p className="portal-panel" role="status">Loading activities…</p>}>
      <PublishedActivities {...props} />
    </Suspense>
  );
}
