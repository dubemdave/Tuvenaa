# Tuvenaa launch readiness

## Current decision

The production handover is pending. The current development project has five labeled published demos and zero published genuine activities. The repository has no linked Vercel project or production Supabase target. No production migrations, SMTP settings, administrator invites or real payment transactions were applied in this phase.

| Area | Verified work | Outstanding requirement |
| --- | --- | --- |
| Public site and account flows | Existing responsive site, service-fee disclosures and customer tools remain available in development. Deployed signup now has an explicit closed-by-default setting. | Test production registration, confirmation, recovery, login, logout and session persistence on the actual HTTPS domain with production email delivery. |
| Activities and administration | Existing administrator publication, account visibility, private media and access restrictions remain in place. | Supply client-approved activities and cleared media. Publish and verify them on the intended production project. |
| Membership billing | Existing test checkout remains separate. The staged live code and all eight migrations passed the local receipt, activation, role and isolation checks. | Obtain merchant approval, configure live callback and signing credentials, and verify an authorized transaction and delivery only after launch approval. |
| Data and hosting | A fresh local migration run passed the clean-database preflight. The Vercel upload allowlist excludes local credentials, database tooling, and QA records. | Provision a distinct Supabase project and grant access to the Vercel team and protected Preview project. Confirm remote protection and runtime settings. |
| Administrator handover | The verified temporary development administrator remains in place. | Complete the private client onboarding and verified handover below before revoking the temporary role. |

Lint, TypeScript, the production build, nine payment and signup-control tests, isolated test and live payment database tests, and the clean eight-migration preflight passed. The rebuilt local preview passed nine public routes at 320, 375, 768, 1024 and 1440 pixels, with sixteen automated accessibility scans. No configured server secrets or their environment variable names appeared across 71 browser assets. The npm runtime dependency audit reported zero advisories.

## Environment boundaries

| Environment | Purpose | Signup and payments |
| --- | --- | --- |
| Development | Existing `tuvenaa-dev` project and loopback preview | Supabase signup is restricted. Paystack test payments and demos live here. |
| Protected preview | Client inspection on a stable HTTPS preview hostname | Use Vercel Deployment Protection and a staging database. Keep signup closed except during a controlled onboarding window. Use test credentials only if checkout is part of the preview review. |
| Production | Approved domain and a newly provisioned Supabase project | Start with signup and live checkout closed. Admit customers and accept payments only after launch approval. |

## Private client preview

1. Have the hosting owner grant access to the intended Vercel team and project. Enable Vercel Authentication for Preview and grant the client access before sharing the URL. Deploy in the Preview environment and confirm an anonymous browser receives the protection challenge.
2. Choose the stable protected preview hostname before configuring email links. Set `TUVENAA_SITE_URL` to that HTTPS origin and use exactly that origin in Supabase Auth. Set Preview environment variables before building, since Next.js embeds the public Supabase URL and publishable key in the build.
3. Use a separate staging project or explicitly approved development data. Exclude production keys and customer data from the review environment. Keep `TUVENAA_SIGNUP_ENABLED=false` and both live payment flags false during ordinary review.

[Vercel Deployment Protection](https://vercel.com/docs/deployment-protection) · [Vercel Authentication](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/vercel-authentication)

## Clean production database and authentication

1. Create a new Supabase project under the authorized owner. Review the exact project reference and pending migration list before applying migrations. Apply the repository migrations in order. Leave the development seeds and the development Auth hook in `tuvenaa-dev`.
2. Run [the read-only database preflight](../../supabase/operations/production-preflight.sql). Before onboarding, expect zero accounts, demos, test payments, test entitlements and live payments. Payment modes must both be off, the restricted development hook must be absent, and all listed permission and private storage checks must be true. After onboarding, the expected account and approved activity counts will change.
3. On production, set Supabase **Site URL** to the exact approved HTTPS origin. Add only its exact `/auth/confirm` redirect. Use the signup and recovery templates with `{{ .SiteURL }}`, `{{ .TokenHash }}`, and the correct `signup` or `recovery` type from the project README. Leave email confirmation enabled.
4. Configure the client-approved production SMTP provider and verified sender in Supabase. Test that an authorized recipient can receive and directly use a confirmation and a reset email. Validate wrong-origin rejection, invalid and used tokens, session persistence and logout on the actual deployed hostname. Store SMTP credentials in the provider configuration and runtime secrets in Vercel’s server environment.
5. Keep Supabase signup disabled and `TUVENAA_SIGNUP_ENABLED=false` until launch review. When opening registration for launch, verify the production Auth hook settings are free of development-only rules and enable the two signup settings together.

[Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## Administrator handover

1. Use the already authorized permanent administrator identity and a private onboarding window. Allow only her email address at the provider during onboarding. If the preview signup form is needed, open its app flag only during that window. She enters and controls her own password and opens the confirmation link from a mailbox she controls.
2. Verify that the exact account is confirmed, then assign the administrator role from the trusted project using the [existing provisioning procedure](../../README.md#provision-the-initial-administrator). Keep the customer account separate.
3. Have her sign in and confirm that she can open the administrator overview and Payments. Verify the customer cannot enter either page. Confirm handover, then revoke the temporary administrator’s role in the project where it was granted and close the onboarding window.

## Membership billing launch controls

The staged live path uses a separate transaction ledger, a distinct reference prefix, configured live credentials, Paystack's live verification domain and the standard Premium membership field. It records one successful verified transaction and grants access in a single database transaction. Test entitlements stay in development. A live-ready database rejects test mode and demonstration content.

1. Wait for merchant approval. In Paystack Live Mode, configure the approved production origin followed by `/dashboard/membership/checkout/return` as the callback and `/api/paystack/webhook` as the webhook. Keep the webhook reachable by Paystack and verify a signed delivery. The application verifies receipts independently using Paystack’s transaction API.
2. Keep `TUVENAA_PAYSTACK_LIVE_ENABLED=false` and `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED=false` until the production project, origin, content and payment checks receive explicit approval. Store the live key and any dedicated live signing secret in Production environment variables. Set `TUVENAA_PAYSTACK_LIVE_PROJECT_REF` to the distinct production database. Rebuild with the matching production public Supabase settings. Preview and development cannot start live checkout.
3. After separate launch authorization, have the database owner enable the live billing singleton and its `accept_new` control. In Vercel Production only, enable the live integration and checkout flags. Keep `TUVENAA_PAYSTACK_TEST_ENABLED=false`. Verify the authorized first live transaction end to end, including the ₦6,500 amount, NGN currency, verified customer, callback, delivered webhook, admin record and one Premium activation.
4. To pause new purchases while settling already initiated ones, disable `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` and the database `accept_new` flag. Keep reconciliation enabled during that period. Use the administrator Payments ledger and Paystack for refunds, disputes, missing checkout links and mismatched receipts. Automated refunds and chargeback revocation are separate work.

[Paystack verification](https://paystack.com/docs/payments/verify-payments/) · [Paystack webhook signatures](https://paystack.com/docs/payments/webhooks/)

## Content and scope

- Publish only client-approved content with cleared rights using administrator draft, preview and publication. Provide accessible instructions and private media where required. Validate each exercise with a customer using the intended level of access.
- Keep demonstration exercises and test transaction records in development. Keep separate service prices visible with the booking and payment limitations. Premium checkout collects the one-time membership fee only.
- Review the final customer terms, privacy notice, support arrangements and refund handling before launch.
