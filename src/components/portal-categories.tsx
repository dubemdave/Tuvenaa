"use client";

import { Crown, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { activities } from "@/lib/activities";
import type { MembershipStatus } from "@/lib/supabase/database";

export function PortalCategories({ membership, suspended = false }: { membership: MembershipStatus; suspended?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (selected && element && !element.open) {
      element.showModal();
      dismiss.current?.focus();
    }
  }, [selected]);

  return (
    <>
      <div className="portal-categories">
        {activities.map(({ id, title, description, fee, icon: Icon }) => (
          <article className={`portal-category portal-category-${id}`} key={id}>
            <span className="category-icon"><Icon size={20} aria-hidden="true" /></span>
            <h3>{title}</h3>
            <p>{description}</p>
            <p className="service-fee"><span>Service fee</span><strong>{fee}</strong></p>
            {id === "culture" ? <Link className="button button-outline portal-activity-action" href="/dashboard/activities/culture" aria-label="Chat Foreigners: Coming soon">Coming soon</Link>
            : membership === "premium" && !suspended ? (
              <Link className="button button-outline portal-activity-action" href={`/dashboard/activities/${id}`} aria-label={`View activity: ${title}`}>View activity</Link>
            ) : (
              <button type="button" className="button button-outline portal-activity-action" aria-haspopup="dialog" aria-label={`View activity: ${title}`} onClick={(event) => {
                trigger.current = event.currentTarget;
                setSelected(title);
              }}>View activity</button>
            )}
          </article>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="premium-dialog"
        aria-labelledby="premium-dialog-title"
        aria-describedby="premium-dialog-state premium-dialog-description"
        onClose={() => {
          setSelected(null);
          trigger.current?.focus();
        }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        {selected && (
          <div className="premium-dialog-body">
            <button type="button" className="premium-dialog-close" aria-label="Close premium access dialog" onClick={() => dialog.current?.close()}>
              <X size={21} aria-hidden="true" />
            </button>
            <span className="category-icon violet"><Crown size={23} aria-hidden="true" /></span>
            <h2 id="premium-dialog-title">{suspended ? "Premium access suspended" : "Premium account required"}</h2>
            <p id="premium-dialog-state">{suspended ? "Access is temporarily suspended" : "Access locked — Premium members only"}</p>
            <p id="premium-dialog-description">{suspended
              ? `Access to ${selected} can resume when your existing membership is restored.`
              : `Activate Premium membership to access eligible ${selected} activities and collect virtual TunePoints.`}</p>
            <div className="premium-dialog-actions">
              <Link className="button button-primary" href="/dashboard/membership" onClick={() => dialog.current?.close()}>
                {suspended ? "View membership" : "Activate membership"}
              </Link>
              <button ref={dismiss} type="button" className="button button-outline" onClick={() => dialog.current?.close()}>Maybe Later</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
