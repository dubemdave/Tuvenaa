import type { ReactNode } from "react";
import { policyVersion } from "@/lib/account/validation";

export const registeredBusinessAddress =
  "SHOP 2, PLOT 39 NKPOKITI ROAD BESIDE HOUSE ON THE ROCK CHURCH IND. LAYOUT ENUGU, OGUI, OGUI, ENUGU-NORTH, ENUGU STATE, NIGERIA";

export function PolicyPage({ title, children }: { title: string; children: ReactNode }) {
  const publicationDate = process.env.TUVENAA_POLICY_PUBLICATION_DATE?.trim();
  const date = publicationDate && /^\d{4}-\d{2}-\d{2}$/.test(publicationDate)
    ? new Date(publicationDate)
    : null;
  const effectiveDate = date && !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === publicationDate
    ? date.toLocaleDateString("en-NG", { dateStyle: "long", timeZone: "UTC" })
    : null;

  return (
    <main id="main" tabIndex={-1} className="shell policy-page">
      <h1>{title}</h1>
      <p className="policy-version">
        Version {policyVersion} · {effectiveDate
          ? <>Effective <time dateTime={publicationDate}>{effectiveDate}</time></>
          : "Effective on first public publication"}
      </p>
      {children}
    </main>
  );
}
