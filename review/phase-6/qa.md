# Tuvenaa Phase 6 quality assurance

## Local previews

- [Customer dashboard](http://127.0.0.1:3000/dashboard)
- [Customer activity library](http://127.0.0.1:3000/dashboard/activities)
- [Administrator overview](http://127.0.0.1:3000/admin)
- [Administrator Payments](http://127.0.0.1:3000/admin/payments)

Sign-in opens the customer dashboard. Open the administrator link in the browser session for the temporary administrator account. The customer session receives a 404 from the administrator role guard.

## Hosted development checks

- [x] Paystack verified one successful ₦6,500 test transaction. The original `charge.success` webhook was replayed and Paystack recorded HTTP 200.
- [x] The replay left exactly one test Premium entitlement. The separate customer’s base membership remained Free and the hosted balance remained 20 TunePoints.
- [x] The verified temporary administrator account received its intended role. Hosted row-level security returned the successful payment, administrator overview, customer directory and 13 activity audit entries under that identity.
- [x] The actual payment record rendered with the reference, amount, status, customer link and verification timestamp in an isolated render test of the Payments page. The available hosted browser session was the customer session and correctly received a 404. A visual check in the signed-in temporary administrator’s browser remains available at the Payments link above.
- [x] Five labeled demonstration activities were published only on `tuvenaa-dev`, one per category. The hosted customer library showed all five, and the customer could open the rhythm quiz.
- [x] Hosted role checks confirmed all five demos were accessible to the eligible customer and exposed no quiz answer keys. Creating, editing, unpublishing and republishing were exercised through the activity RPCs.
- [x] Hosted signup is disabled and email confirmation remains required. The final hosted inventory had only the two approved accounts, one successful payment, one test entitlement and zero customer submissions.

The [development seed](../../supabase/development/phase6-demo-activities.sql) is separate from the migrations. It requires the isolated development test switch and exactly one verified administrator. Archive, submission review and award regressions use a local PostgreSQL fixture.

## Code corrections

- Auth, customer and administrator pages that submit native forms now send the origin needed by Next.js request validation. The referrer policy omits page paths and query strings.
- The FAQ and development policy pages now describe test checkout and the payment data it records. The separate individual service fees and their unavailable booking and payment flows are identified on the public and customer pages.

## Regression results

- [x] Lint, TypeScript checking and the production build passed.
- [x] Chrome rendered nine public routes at 320, 375, 768, 1024 and 1440 pixels without horizontal overflow. Sixteen automated accessibility scans passed. Navigation, the FAQ, keyboard carousel controls, optimized images, password visibility and service price copy were exercised.
- [x] Six payment regression tests and the complete local database payment suite passed. Coverage includes duplicate delivery, manipulated amounts, signatures, payment isolation and activation grants.
- [x] The local administrator database suite passed customer search, activity revisions and archiving, approval and rejection, duplicate reward protection, existing membership controls and private media.
- [x] The isolated registration browser suite passed origin mismatch detection, email confirmation, independent sign-in, profile and policy creation, and the single 20-TunePoint welcome award.
- [x] The isolated administrator and customer browser suites passed activity editing, publishing and archiving, quiz retries, submission approval and rejection, suspension and restoration, audit history, protected media, Free access restrictions, paid-service restrictions, logout and responsive accessibility.
- [x] The isolated account browser suite passed profile editing, invalid credentials, session reload, recovery-token isolation, password update, sign-in with the updated password and sign-out.
- [x] The credential file is Git-ignored. A scan of 71 built browser assets found none of the three configured server secret values and no references to the server-only credential settings.

During initial browser QA, the preview build retained the hosted Supabase public URL. Hosted signup rejected the fixture requests. The hosted inventory confirmed no extra accounts or submissions. The signed-in browser fixtures use a separate build against loopback Auth and PostgreSQL.

## Production prerequisites

- [ ] After testing, open a restricted signup window for the approved permanent administrator. Provide a verification email that she can access privately. She chooses her own password and confirms her email.
- [ ] Grant the permanent administrator role after confirmation. Verify her signed-in access to the overview and Payments, then revoke the temporary administrator role and close the signup window.
- [ ] Review the production terms and privacy notice, approve genuine activity content and confirm any required content rights.
- [ ] Set up the isolated production environment and a durable HTTPS webhook before enabling any production payments. Complete a separate approval for live credentials, payment activation and public signup.

This review used Paystack Test Mode and the local preview. The website has not been publicly deployed.
