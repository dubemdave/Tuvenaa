# Tuvenaa

Tuvenaa brings together five types of guided digital activities. Phase 2 adds verified accounts, a customer workspace, and an administrator authorization foundation to the approved public homepage.

## Local development

Use Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open [Tuvenaa locally](http://127.0.0.1:3000).

Contact Support uses the client-authorized Telegram chat. To configure an authorized replacement, set `TUVENAA_TELEGRAM_URL` in `.env.local` before starting development or building for production. Only HTTPS `t.me` username links are accepted. An invalid override falls back to the FAQ.

```sh
npm run lint
npm run typecheck
npm run build
npm run start
```

## Connect a development Supabase project

1. Use a new, authorized development project with the Email provider and **Confirm email** enabled. Keep unused providers and anonymous sign-ins disabled. Set the provider’s minimum password length to 12 to match Tuvenaa.
2. Apply the unapplied files under `supabase/migrations` in timestamp order. A Phase 3 database needs `20261127000500_administrator_controls.sql` and `20261127000600_administrator_workspace.sql`. A new database needs all six. You can run each unapplied file in the project SQL Editor. The welcome migration awards 20 TunePoints to new registrations and preserves existing accounts and balances.
3. Copy `.env.example` to `.env.local`. From the authorized project’s Supabase Connect dialog set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Set `TUVENAA_SITE_URL` to your exact browser origin, for example `http://127.0.0.1:3000`, and generate a 32-byte hex value for the server-only `TUVENAA_RECOVERY_SECRET` using the command in the example. The site origin must use HTTPS outside loopback. A service-role key is unnecessary and must never be added to a `NEXT_PUBLIC_*` variable.
4. In the project’s Auth URL configuration, set **Site URL** to the same origin and add its exact `/auth/confirm` callback to **Redirect URLs**. For `http://127.0.0.1:3000`, use `http://127.0.0.1:3000/auth/confirm`. If you choose `localhost`, use it in the browser, environment, and Supabase settings. Their cookies are scoped to different hosts. Use the corresponding HTTPS origin and callback for deployment.
5. In **Authentication → Email Templates**, set the link in **Confirm signup** and **Reset password** to the following. The signup type is specific to registration tokens. Supabase’s general email type can also verify a recovery token.

   | Template | Link target |
   | --- | --- |
   | Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` |
   | Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` |

   Use an authorized test mailbox. Supabase’s built-in SMTP only sends to organization team addresses and is subject to a low project-wide rate limit. Configure custom SMTP for customer addresses. Test each template separately and disable provider link tracking for verification messages. Opening either link displays a confirmation form. Submitting the form consumes the token.
6. Restart the development server after changing environment variables. Set the public variables before building a production preview, since Next.js embeds them at build time. Register a test user, confirm the address, then verify sign-in, reload, logout and password reset. Test a second user for profile isolation. With no configuration, the public site is available, account submissions are disabled, and protected pages redirect to the sign-in page.

Review the development terms and privacy text before accepting public registrations. When those documents change, update their displayed versions, the server version constants, and the signup trigger together in a new migration.

### Registration troubleshooting

- The isolated dashboard demo starts with `TUVENAA_AUTH_MODE=demo`. Registration is disabled there. Leave that flag unset when running against your authorized Supabase project.
- Before retrying, find the original attempt in the project's Auth and PostgreSQL logs and check the email's account and confirmation status in Auth Users. The app records sanitized provider codes and HTTP statuses for unexpected signup failures. For an Auth database error, use the matching PostgreSQL event to distinguish a trigger error, a unique username violation, and missing schema. Avoid copying raw Auth logs, whose entries may contain account data.
- After configuration, submit one signup with an authorized mailbox and a unique username. Confirm through the received email, then sign out and sign in again. Verify the account has its profile, Free membership, the current terms and privacy acceptance, and one `welcome` ledger entry worth 20 TunePoints.

### Controlled hosted Auth test

Set up custom SMTP and the two email templates above before testing the hosted flow. Tuvenaa's confirmation route expects a token hash and an explicit signup or recovery type. New Supabase Free projects using built-in SMTP cannot edit the default templates. Custom SMTP unlocks editing and allows delivery outside the project team. Use a verified sender and turn off link tracking for Auth mail. A successful recovery HTTP response does not establish inbox delivery. Compare the Auth log, SMTP delivery event, and arrival in the test inbox.

1. Keep public signup disabled until a Supabase **Before User Created** hook has been installed and verified to permit only the exact test email. With the hook in place, open registration for the test and keep **Confirm email** enabled. Reject a signup outside the allowlist before testing the approved mailbox. Use a test mailbox under your control, and enter passwords and verification links only in your browser.
2. Register once from `http://127.0.0.1:3000/register` with a unique username and accept the current policies. Confirm that sign-in is blocked before confirmation. Open the received confirmation link on the same host and submit the confirmation form. Verify the customer dashboard, Free membership, current policy acceptance, and exactly one `welcome` ledger entry worth 20 TunePoints. Reload the dashboard to check persistence.
3. Sign out and verify that opening the dashboard requires sign-in. Submit one recovery request for the test mailbox. Open the received link, verify it, and set a new password. Check that the reset link cannot be reused, the old password fails, and the new password opens the dashboard. Reload, check that the balance is still 20 TunePoints, then sign out and confirm the dashboard is protected again.
4. Disable signup again before removing any temporary Auth hook or allowlist. Record the outcome without retaining passwords, recovery links, or email verification tokens.

The hosted `tuvenaa-dev` check on November 28, 2026 found one authorized, confirmed account with a profile, current policy acceptance, Free membership, and exactly one 20-TunePoint welcome event. Supabase logs corroborated OTP verification, sign-in, an authenticated account read, a recovery request, a password update, and logout. The testing account owner confirmed the Mailtrap emails arrived and the browser flows for confirmation, sign-in with the updated password, dashboard access, session persistence, and logout worked. Public signup remained restricted.

## Provision the initial administrator

Register and verify the intended administrator through the ordinary customer flow. Confirm the account’s identity independently, then locate its UUID by the exact verified email in the Supabase project's Auth Users view. From the scoped, authorized project SQL Editor, substitute that UUID and exact verified email in the statement below. Check the returned row before asking the person to sign in and open `/admin`.

```sql
update public.account_access as account
set role = 'administrator'
from auth.users as auth_user
where account.user_id = auth_user.id
  and auth_user.id = '00000000-0000-0000-0000-000000000000'::uuid
  and auth_user.email = 'replace-with-exact-verified-email@example.test'
  and auth_user.email_confirmed_at is not null
  and account.role = 'customer'
returning account.user_id, account.role;
```

Expect exactly one returned row. Record approval in the project’s administrative records. To revoke access, set that exact account’s role back to `customer` through the same trusted database context. The app reads the database role on protected admin requests. There is no public admin registration.

## Account architecture

- Server Actions validate inputs and run all account operations with the Supabase publishable key. Next.js Proxy refreshes cookies on account routes. Protected pages and mutations verify the user server-side and use the user’s JWT for database access.
- Auth cookies are HttpOnly and SameSite=Lax, with Secure enabled for HTTPS. Password recovery uses a separate cookie namespace and a signed 10-minute grant bound to the recovery session. The browser client is configured for public queries without persisted account tokens.
- `profiles` permits the owner to edit name, username and phone. `account_access` and `terms_acceptances` are read-only to the owner through RLS. A database trigger inserts all three records at signup using database defaults for customer role, Free membership and zero balances.
- The verified email is displayed in the profile. An email-change interface is outside this phase.
- `tune_point_events` records each welcome award under a unique account and event key. Customers can read their own entries. The signup transaction is responsible for issuing the award and updating the balance.
- Activity detail routes verify Premium membership on the server. Service fees in euros are separate from the one-time Premium fee in naira. Individual service booking and payment collection remain unavailable.

## Phase 3

The activity catalogue shows published entries to Premium members. Only entries marked available and included in Premium can expose content or take submissions. Leave `service_payment_required` true for fee-bearing services. Even a Premium account cannot open their instructions, media, or submission endpoint in this release.

- **Administrator API.** Signed-in administrators can use `GET /api/admin/activities?activityId=<uuid>` to read a draft, or `GET /api/admin/activities?status=submitted&offset=0` for a review queue. The equivalent Supabase RPCs enforce the same role checks and can be called with an administrator’s authenticated session.
- **Writing activities.** `POST /api/admin/activities` accepts `{ "operation": "save", "activityId": null, "activity": { ... } }`. Omit the ID or use `null` for create and supply the existing UUID for a full edit. Fields are `category_id`, `title`, `description`, `instructions`, `activity_type`, `reward_points`, `estimated_minutes`, `available`, `service_payment_required`, `is_demo`, and `rights_confirmed`. Optional media fields are `media_key` and `media_type`. Quiz drafts also supply `questions` as `[{ "prompt": "...", "choices": ["...", "..."] }]` and `answer_key` as a matching array of zero-based answer indices. Fields `activity_type` and `category_id` accept the values in the migrations. The server keeps quiz keys private.
- **Publication and review.** Publish separately with `{ "operation": "publication", "activityId": "<uuid>", "published": true }`, or use `false` to withdraw. Editing an activity returns it to draft so updated content can be checked before publication. Review with `{ "operation": "review", "submissionId": "<uuid>", "decision": "approve", "note": "Optional customer-visible feedback" }`. Decisions are `under_review`, `approve`, or `reject`. Use JSON and the configured site origin on cookie-authenticated POST requests. Saves, publication changes, and review decisions are audited.
- **Completion and TunePoints.** Quiz responses are scored on the server. Text, written, audio, and video responses go to review. In-progress status tracks the current form while the browser tab is open. Approval creates a completed status and applies the reward together in one database transaction. A request ID makes retries safe. Completion and ledger uniqueness prevent repeat rewards. Submitted reward values and titles are snapshotted. Existing welcome entries stay intact, and any legacy balance difference receives an opening-balance reconciliation entry without changing the balance. Daily counts use Africa/Lagos midnight boundaries.
- **Private media and content.** Upload only licensed or authorized objects to `tuvenaa-activity-media` using the trusted Supabase Storage dashboard. Use names such as `lessons/authorized-intro.mp3`, with ASCII letters, digits, underscores, or hyphens in each path segment. Supported types are MP3, M4A, WAV, MP4, and WebM, with MIME validation and a 25 MiB limit. Provide accessible text alternatives in the activity instructions. Attach the private object key and MIME type when saving the draft, then confirm rights before publishing. The app streams authenticated media through a protected route, with byte-range support and without public or signed URLs. Do not add customer upload policies to this bucket.

There are no seeded production activities. Supply and review genuine content before publishing. An optional development example must set `is_demo: true` and be clearly named as a demonstration. Do not use real employment listings, celebrity material, or live chat claims without authorization and fulfilment.

## Phase 4 administrator workspace

Sign in with a verified account provisioned through the procedure above and open `/admin`. The workspace has Overview, Customers, Activities, Submissions, Memberships, Payments and Audit History.

- Use **Activities** to save drafts, configure quiz pass marks and completion requirements, preview the customer experience, and publish authorized content. Published activities return to draft after an edit. Archiving permanently removes an activity from the catalogue and preserves its submissions and completions.
- For authorized audio or video, confirm content rights and use **Upload private media** on the activity editor. The dashboard accepts supported files up to 4 MiB. For larger files up to the 25 MiB bucket limit, use the trusted Supabase Storage dashboard and attach the private key and MIME type in the editor. Existing private media can be previewed only by authenticated administrators or eligible customers through their respective routes. Browser-uploaded keys are immutable and become attached when the draft is saved.
- **Submissions** records the reviewer, decision, time and feedback. New submissions retain the requirements at the time of submission. Earlier submissions may lack a requirements snapshot. Rejection requires customer-visible feedback. Approval uses the existing transactional ledger.
- **Memberships** changes access to an existing Premium entitlement. Each suspension or restoration requires a reason and adds a history and audit record. A suspension takes effect for activity reads, submissions, approval and media. The administrator cannot convert a Free customer to Premium through these controls. Activation dates are shown only when recorded by a trusted process.
- Use an isolated Supabase development project for role, membership and Storage integration tests. The migrations do not ship sample accounts, payments or content. Keep the private bucket configuration and confirm both an administrator and a separate customer can perform only their intended actions before launch.

## Phase 5 Paystack test payments

The signed-in checkout starts at `/dashboard/membership/checkout`. The one-time fee is ₦6,500 (650000 kobo) and each transaction is tied to a confirmed customer account on the server. The Paystack callback and the signed webhook verify the transaction against Paystack's API before writing a test entitlement. A single pending checkout is reused after cancellation or an inconclusive response. The admin Payments page shows test transactions, status, owner and timestamps. Existing Premium memberships remain in the main account table. Test entitlements are separate and have no effect on an environment with test payments disabled.

### Protected Preview checkout

1. In Vercel, verify the project's Production Branch and enable Vercel Authentication for Preview. Use a non-production branch and confirm that an anonymous request to the Preview presents the Vercel sign-in challenge. Keep protection enabled for every page. Use a stable HTTPS Preview origin and grant Vercel access to the invited reviewers.
2. Set these Vercel variables for **Preview** only. Use the exact staging origin for `TUVENAA_SITE_URL`, the development project URL and publishable key for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and a private `TUVENAA_RECOVERY_SECRET` of 64 hexadecimal characters. Set `TUVENAA_PAYSTACK_TEST_PROJECT_REF` to the same development project reference, `TUVENAA_PAYSTACK_TEST_ENABLED=true`, and enter the server-only `SUPABASE_SECRET_KEY` and `PAYSTACK_TEST_SECRET_KEY`. Set `PAYSTACK_TEST_WEBHOOK_SECRET` only if the Test Mode dashboard supplies a dedicated signing secret. Set `TUVENAA_SIGNUP_ENABLED=false`, `TUVENAA_PAYSTACK_LIVE_ENABLED=false`, and `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED=false`. Redeploy Preview with these settings.
3. In Supabase Auth, allow the exact Preview origin followed by `/auth/confirm`. For a development project shared by loopback and Preview, confirmation and recovery templates can use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=signup` and `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery` respectively. The app supplies the full confirmation URL. Verify email links on both approved origins after changing templates.
4. In Paystack Test Mode, set the callback to the Preview origin followed by `/dashboard/membership/checkout/return`. For the webhook, use an HTTPS tunnel connected to the loopback relay on port `3098` and set Paystack's Test Webhook URL to the tunnel origin followed by `/api/paystack/webhook`. In the relay's private environment set `TUVENAA_TEST_WEBHOOK_PREVIEW_ORIGIN` to the same Preview origin and `TUVENAA_VERCEL_WEBHOOK_BYPASS_SECRET` to the Vercel project's Protection Bypass for Automation secret. Keep the secret in the relay process and outside URLs. The relay accepts only the webhook POST, forwards it to the single configured Preview route, and preserves the signed body. Tuvenaa still verifies the Paystack signature and transaction independently. Keep the tunnel and relay running for the full delivery test.
5. Use an authorized Free customer without an existing test entitlement to complete a test checkout. Check the successful browser return, the `200` delivery in Paystack Test Mode, exactly one entitlement and the corresponding administrator payment record. Verify that the Preview still prompts anonymous browsers for Vercel authentication.

1. Confirm the CLI is linked to the isolated `tuvenaa-dev` project before reviewing and applying `20261128000100_test_membership_payments.sql`. Use `supabase db push --dry-run` to review the pending schema change first. Keep public signup restricted. The new database switch defaults to off.
2. Switch the Paystack dashboard to **Test Mode**. Copy the `sk_test_` key from **Developers → API configuration** to `PAYSTACK_TEST_SECRET_KEY` in the ignored local `.env.local`. If the dashboard offers a dedicated **test** signing secret, set `PAYSTACK_TEST_WEBHOOK_SECRET` to it. Leave that setting empty when Paystack uses the legacy `x-paystack-signature` header. Hosted checkout does not need a public Paystack key. Copy the isolated Supabase project's `sb_secret_` key to `SUPABASE_SECRET_KEY`. Keep these values on the server and out of Git, chat, and logs.
3. Set `TUVENAA_PAYSTACK_TEST_PROJECT_REF` to the exact development project reference, set `TUVENAA_PAYSTACK_TEST_ENABLED=true`, and restart the preview. The app also requires the matching canonical Supabase URL and refuses the feature in Vercel production. Set the database switch below only from the SQL Editor of the isolated development project.

   ```sql
   update tuvenaa_private.payment_test_environment set enabled = true where singleton;
   ```

4. Set **Test Callback URL** to `http://127.0.0.1:3000/dashboard/membership/checkout/return` when testing in a local browser. Tuvenaa supplies a callback with the transaction reference for each payment. Set **Test Webhook URL** to the public HTTPS hostname followed by `/api/paystack/webhook`. Paystack cannot deliver webhooks to loopback. For a temporary local test, run `node scripts/paystack-test-webhook-relay.mjs` and point the HTTPS tunnel at `http://127.0.0.1:3098`. This relay only forwards POSTs to the webhook path. Keep it and the app on port 3000 running during the test. The legacy verifier checks the HMAC-SHA512 of the raw body using the test secret key. Temporary verification or database failures return a retriable response.
5. Before the successful payment, check a Free customer is denied eligible Premium content, then test cancellation and a decline using Paystack's test instruments. Complete a successful checkout, check the customer dashboard and activity access, and compare the test reference with the admin Payments row. Re-deliver that signed success event and confirm there is still only one entitlement. Individual service fees remain separate.

`node --test tests/payments.test.mjs` runs the provider and route regression tests with local fixtures and does not require credentials.

Paystack references for [transactions](https://paystack.com/docs/api/transaction/), [verification](https://paystack.com/docs/payments/verify-payments/), [webhooks](https://paystack.com/docs/payments/webhooks/), and [test payments](https://paystack.com/docs/payments/test-payments/).

## Phase 7 production preparation

Use the [launch-readiness runbook](review/phase-7/launch-readiness.md) for the protected client preview, clean production database, production email configuration, administrator handover and live checkout approval. The application and database keep live checkout disabled by default.
