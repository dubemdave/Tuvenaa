# Tuvenaa production launch runbook

## Release decision

Keep public registration and real-money checkout closed until the owner approves launch. The live `tuvenaa.com` domain serves the approved production deployment `dpl_ApAM9dCcZVjKcSMjX7AbTG7SjfCc`. The prior deployment `dpl_EbiH51v96JURU93CNGUrZWWWPoU5` is available for rollback.

The existing protected deployment `dpl_EZHCtaE1GHFcmVmduU1dKhHdSr8W` was built with Production settings and Vercel Authentication at `tuvenaa-hzutqs63k-dubem4.vercel.app`. It predates the final policy address and publication date changes. Build the final candidate from the approved source when the publication requirements below are met.

The Vercel project owner's API reported active Hobby billing. Vercel limits Hobby to personal, non-commercial use. Before commercial launch, the billing owner must upgrade the existing scope to Pro or move the project to a client-owned commercial scope, then verify the domain, Production variables, Vercel Authentication, deployment history and owner access. [Vercel Hobby plan](https://vercel.com/docs/plans/hobby)

| Boundary | Project or setting |
| --- | --- |
| Development and protected Preview | `tuvenaa-dev`, `rqvcjmnprolbeqrsdjec`. Keep existing users, demonstration content, Paystack test records and test entitlements there. |
| Production database | `tuvenaa-prod`, `orwuyuucnabjmyambwan`, in the existing Tuvenaa organization in the Ireland region. Separate Auth, Storage and database. |
| Production site and Auth Site URL | `https://tuvenaa.com` |
| Production Auth redirect | `https://tuvenaa.com/auth/confirm` |
| Paystack Live Callback URL | `https://tuvenaa.com/dashboard/membership/checkout/return` |
| Paystack Live Webhook URL | `https://tuvenaa.com/api/paystack/webhook` |

## 1. Database and activity release

- [x] Review the empty production history, dry-run and apply the nine committed migrations against the explicit production project reference. Use the clean project configured above. Keep source data in development.
- [x] The initial [production preflight](../../supabase/operations/production-preflight.sql) verified zero accounts, media, activities and payment records. It also verified RLS, restricted customer permissions, the signup trigger and the private media bucket. Both payment modes were closed.
- [x] Reran production preflight after publication. Found three accounts, 16 imported and published activities, seven private media objects, zero demo activities, zero test payments and entitlements, and zero live payments. RLS, private storage access policies and both closed payment modes were verified.
- [x] Staged the seven bundled media files in the private production bucket under the starter importer's immutable keys. Verified the stored bytes and confirmed anonymous requests could not read any asset.
- [x] Imported and published 16 approved non-demo activities through the permanent administrator session. Production shows five listening challenges, five digital skills exercises, four educational games, and two original animations. Audit History contains 16 publication events. Language activities and live chat are unavailable.
- [x] Played all five audio files and both videos in a browser using local copies matched byte for byte with private production objects. Anonymous production media requests were rejected. A rolled-back production database check verified eligible content, scoring on all 16 activities, wrong-answer rejection, hidden answer keys, and one five-TunePoint award per completion across repeat requests. The test account remained Free with 20 welcome points and no saved test submissions or rewards.
- [x] Completed all 16 activities through `tuvenaa.com` using the owner-authorized QA customer. All five audio tracks and both videos played through the authenticated production media route. Verified entry and choice forms, picture matching, memory reveal and hide, incorrect-answer feedback and retry, completion persistence after reload, and administrator denial. The production ledger showed 16 distinct completion rewards of 5 TunePoints for 80 points. Removed only the new QA submissions and their linked records, restored Free membership and the original 20-point welcome entry, and confirmed the browser again denied Premium content. Payment tables were untouched and live checkout stayed closed.
- [ ] Keep the demonstration SQL in development. Do not copy accounts, submissions, TunePoints histories, test payments, test entitlements or Storage from that project. The bundled original assets are the source for production media.

## 2. Production email and Auth

- [x] Scope production Supabase Auth to the exact HTTPS origin and confirmation route. Enforce the 12-character password minimum, keep email confirmation required and keep provider signup closed. The [production Auth configuration](../../supabase/operations/production/supabase/config.jsonc) contains only the prelaunch settings managed here.
- [x] Supabase reports that custom SMTP is enabled for Resend on `smtp.resend.com` port `465`, sent as Tuvenaa from `no-reply@tuvenaa.com`. The owner confirmed that Resend verified the sending domain.
- [x] The owner confirmed click and open tracking are off for `tuvenaa.com` in Resend.
- [x] Public DNS contains the Resend SPF, DKIM and return-path MX records.
- [x] Published `v=DMARC1; p=none` at `_dmarc.tuvenaa.com` in the authoritative Vercel DNS zone. This initial policy is non-enforcing. Review a reporting destination and any enforcement change with the domain owner.
- [x] Saved the signup and recovery templates on `tuvenaa-prod`. Source HTML is in [the production templates directory](../../supabase/operations/production/supabase/templates). Both links open the confirmation page and require the customer to submit that page before the token is consumed.
  - Confirm signup — `https://tuvenaa.com/auth/confirm?token_hash={{ .TokenHash }}&type=signup`
  - Reset password — `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
- [ ] Review production Auth rate limits against expected traffic and SMTP quota. Leave anonymous sign-ins disabled. Configure any CAPTCHA alongside the corresponding app integration and test signup, sign-in and reset together.

### Controlled email acceptance

The test mailbox owner confirmed that the Resend signup and recovery emails arrived, the password reset succeeded, and a fresh production sign-in worked. The database confirms the verified address, a sign-in after confirmation, an active session row, the customer role, Free membership, and one 20-TunePoint welcome ledger entry. A rolled-back check confirmed that the account has no test Premium entitlement and is denied by the administrator overview RPC. On the live domain the dashboard stayed signed in after reload and still showed the welcome reward. The Free account was redirected from the Premium music route to Membership and received a 404 on both the administrator dashboard and Payments route.

The temporary test ran on the Vercel-protected prelaunch hostname connected to the same production database. The public registration route stayed closed. The signup allowlist is empty, provider signup is closed, and the canonical-only redirect and email templates were restored after recovery.

On November 30, 2026, a separate controlled signup used the production Auth service. The mailbox owner confirmed email delivery, verification on the public domain without a Vercel login, and customer dashboard access. Supabase confirmed verification and a subsequent sign-in. The one-address enrollment was then closed and its row removed.

1. Confirm the production release is bound to the intended Supabase project. The restricted Auth hook is enabled with an empty allowlist. Use only the owner-approved test mailbox. Verify that an unlisted address is refused before adding the approved mailbox. Keep checkout closed.
2. Register once. Verify pre-confirmation sign-in fails. In Resend and the mailbox, verify that a confirmation message arrived from `no-reply@tuvenaa.com` and the link points to `https://tuvenaa.com/auth/confirm` with the signup type. Open the link in a private browser window without a Vercel session. Record only the host, path, type, delivery outcome and timestamps. Keep the token private.
3. Open the page, confirm the email, sign in and verify a Free customer account with exactly one 20-TunePoint welcome award. Reload to check the session and verify the used confirmation link is rejected.
4. Sign out and request recovery once for that mailbox. Verify delivery and the direct link with the recovery type. Set a new password privately, verify the old password fails and the new password works, check session persistence, and sign out. Verify reuse of the recovery link is rejected. Capture the Resend and Supabase Auth outcomes without copying links or credentials.
5. Close the private enrollment window and confirm both signup gates are closed. Confirm the temporary account remains an ordinary customer. Keep live checkout off.

[Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## 3. Vercel Production environment

Configure these under **Production** only and rebuild the exact release commit. Public Supabase settings are used at build time. Keep the existing Preview variables scoped to Preview.

| Variable | Production value or source |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://orwuyuucnabjmyambwan.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key from `tuvenaa-prod` |
| `TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF` | `orwuyuucnabjmyambwan` |
| `TUVENAA_SITE_URL` | `https://tuvenaa.com` |
| `TUVENAA_RECOVERY_SECRET` | New unique 32-byte hex value for Production |
| `TUVENAA_TELEGRAM_URL` | `https://t.me/Tunevaverifyagency` |
| `TUVENAA_SIGNUP_ENABLED` | `false` |
| `TUVENAA_POLICY_PUBLICATION_DATE` | First public publication date for version 1.0, in `YYYY-MM-DD`, Lagos local date. Leave blank during private review. |
| `TUVENAA_PAYSTACK_TEST_ENABLED` | `false`. Leave the test project reference and test keys out of Production. |
| `SUPABASE_SECRET_KEY` | Server-only `sb_secret_` key for `tuvenaa-prod`, used for payment verification |
| `TUVENAA_PAYSTACK_LIVE_PROJECT_REF` | `orwuyuucnabjmyambwan` |
| `TUVENAA_PAYSTACK_LIVE_ENABLED` | `false` |
| `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` | `false` |
| `PAYSTACK_LIVE_SECRET_KEY` | Server-only Paystack Live Mode key after merchant approval |
| `PAYSTACK_LIVE_WEBHOOK_SECRET` | Dedicated live `whsec_` signing secret if enabled in Paystack |

The Git-ignored `.env.vercel-production.local` on the setup machine holds the initial Production values and a unique recovery secret. Import it privately for **Production only**. Paystack live credentials are added after merchant approval. No Paystack browser key is required for the hosted-checkout flow. Enable Vercel system environment variables so `VERCEL_ENV` identifies Production. Build the verified candidate with `vercel deploy --prod --skip-domain` to stage Production settings while leaving the live domain on its current deployment. The canonical-host email test needs a separately approved production cutover with both public signup and live checkout closed. Keep build credentials in Vercel and record deployment IDs for the release candidate and rollback. Retain Preview deployment protection. Verify HTTPS, canonical redirects and that the intended production webhook can receive a POST from Paystack without an automation bypass.

## 4. Private administrator enrollment

The empty onboarding hook is installed and attached to production Auth. It has no active enrollment. The proposed enrollment host is the same Vercel-protected prelaunch deployment used for the smoke test. Confirm the client can access it privately before starting her short window. The approved authentication smoke-test account stays a customer.

On November 30, 2026, the client verified her existing production account and received the administrator role. The client confirmed access to the Administrator and Payments pages. The authenticated Overview, Customers, Activities, Submissions, Memberships, Payments and Audit History pages loaded. The temporary development administrator role was reverted to customer after handover. The enrollment alias share was revoked, and the production allowlist has zero rows. The prelaunch Auth hook remains enabled as a deny-by-default control until its removal is approved for launch.

1. Verify SMTP first and confirm the client's identity through the existing owner channel. Keep the ordinary registration flags off while preparing enrollment. The client enters her own real profile, accepts the reviewed policies, creates her own password and confirms her own inbox.
2. Verify **Before User Created** is attached to `tuvenaa_prelaunch.before_user_created` in `tuvenaa-prod` before admitting the client. The [hook setup](../../supabase/operations/production-onboarding.sql) denies registration by default. In the trusted SQL Editor run `insert into tuvenaa_prelaunch.signup_window (email, expires_at) values ('APPROVED_EMAIL', now() + interval '2 hours');` with the exact normalized email. Keep the address out of Git.
3. Use the protected signup-enabled deployment for the controlled window and leave the public app signup flag off. Keep the production signup template pointing directly to `https://tuvenaa.com/auth/confirm` so confirmation and sign-in work on the public domain. Confirm the provider rejects an address outside the window. Keep Confirm email enabled and share the registration URL privately through the owner. A dashboard-created password or a bare invite omits the profile and policy acceptance required by the signup trigger.
4. After the client confirms her email, assign the administrator role only to the verified account UUID and exact email using the [existing provisioning statement](../../README.md#provision-the-initial-administrator). Have her sign in independently and open `/admin` and `/admin/payments`. Verify an ordinary customer cannot access either. Close app and provider signup again. Disable the Auth hook and remove the hook block from the prelaunch config before removing its schema. Revoke the temporary administrator role in development only after successful handover and record the decision.
5. For public launch verify no prelaunch hook is enabled or left dangling, the account is email-confirmed, and approved production policies and support details are published. Turn on public registration only with launch approval.

[Supabase Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)

## 5. Paystack acceptance and cleanup

- [x] Hosted Test Mode acceptance on 29 November 2026. Verify Transaction returned success, 650000 kobo, NGN and the test environment. Paystack recorded HTTP 200 for the actual signed success webhook on the current relay's first attempt. Supabase held one successful payment and one test entitlement. Two refreshes of the original callback both showed Successful and preserved the same entitlement timestamp. The account opened a Premium activity. The result page now accepts repeated identical references and rejects conflicts. No second payment was initiated for the retest.
- [x] Disabled the obsolete named Test Mode tunnel in Paystack and stopped the temporary hosted Preview tunnel and relay on port 3099. The earlier failed delivery remains in the provider history.
- [x] Revoked the retired relay's exact Vercel automation bypass and confirmed that requests using it are denied by Deployment Protection. Removed the ignored local copy after verification.
- [ ] In Paystack **Test Mode → Developers → API Configuration**, clear the retired Cloudflare URL from **Test Webhook URL** if still present. This legacy setting does not appear in the separate Webhook Endpoints API.
- [ ] Merchant activation is pending Registration Verification and Business Owner verification. After merchant approval, save the exact live callback and webhook URLs above in Paystack Live Mode. Prefer the dedicated signing secret where offered, and verify the signed webhook and Paystack API independently. Keep the app checkout flag and database `accept_new` off. After the owner approves reconciliation setup, use a signed ping where the account supports it to check delivery without collecting money.
- [ ] After launch approval only, enable the production live integration and checkout flags and the production database live billing controls. Preserve the full regression suite. Verify the first authorized ₦6,500 transaction, NGN currency, correct account, callback, signed webhook, one entitlement, activity access and admin payment history.
- [ ] To suspend new purchases while handling existing transactions, close `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` and the production database `accept_new` flag. Keep verification active for already initiated production payments. Handle refunds and disputes through the agreed support and Paystack workflow. Automated refund and chargeback handling are outside the current implementation.

[Paystack verification](https://paystack.com/docs/payments/verify-payments/) · [Webhook signatures](https://paystack.com/docs/payments/webhooks/) · [Vercel bypass configuration](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)

## 6. Final approval and rollback

- [x] Compared the client-supplied November 30 policies with the [earlier review draft](./launch-policies-for-approval.md) and the implementation. Prepared complete review pages with the requested refund terms, two-business-day acknowledgment target, adults-only accounts, no unnecessary birth date, and optional phone. Kept the private review notes out of the pages. The policy text distinguishes Terms acceptance from viewing the Privacy Notice and discloses Telegram processing if someone chooses that support channel.
- [x] CAC public search returned an active Business Name record matching TWINKLE DIGITAL SERVICE and 9575769. The public result did not show an address. [CAC public search](https://icrp.cac.gov.ng/public-search/)
- [x] The owner supplied the full registered Enugu address, now shared by both policy pages.
- [ ] Confirm the support inbox is monitored within two business days and assign the client a business contact for complaints, refunds and privacy requests. The technical maintainer is responsible for deployments, technical maintenance and security updates. Confirm Paystack’s legal name and trading name under Compliance before enabling Paystack billing. [Paystack business names](https://support.paystack.com/en/articles/10264642)
- [ ] Verify the approved retention schedule in operation. Record the actual retention of support records, provider logs, manual exports and backups. Restrict retention exceptions to authorized access and verify account closure on a disposable account while preserving required financial and audit records. Confirm the operator’s applicable financial-record period with its accountant or adviser. The Nigeria Tax Administration Act identifies a six-year minimum for records covered by its books-and-records rule. [Nigeria Tax Administration Act](https://www.nrs.gov.ng/uploads/NIGERIA_TAX_ADMINISTRATION_ACT_2025_8c945071a7.pdf)
- [ ] Confirm supplier agreements, cross-border safeguards, privacy responsibility and applicable NDPC registration or officer duties. Default Vercel runtime logs are plan-dependent, Resend documents 30-day email and log retention on standard plans, and Supabase database backups exclude stored objects. Document actual configured plans, additional archives and procedures rather than treating the proposed caps as verified. [NDPC guidance](https://ndpc.gov.ng/wp-content/uploads/2025/03/NDP-ACT-GAID-2025-MARCH-20TH.pdf) · [Vercel logs](https://vercel.com/docs/logs/runtime) · [Resend retention](https://resend.com/security/gdpr) · [Supabase backups](https://supabase.com/docs/guides/platform/backups)
- [x] Applied the version 1.0 account migration and the manual bank-transfer migration on November 30, 2026 with signup and payments closed. Verified all 13 pre-existing data fingerprints, seven private media objects, one administrator, and the disabled, empty manual ledger. The account migration accepts a missing phone, enforces adult self-attestation and Terms acceptance, and preserves the signup and welcome-award triggers. [Manual-transfer rollout and recovery](./manual-bank-transfer.md)
- [x] The client approved the Terms of Use, Privacy Notice, account ownership and manual verification of incoming transfers before Premium activation. The version 1.0 pages use final labels and share a publication date.
- [ ] Set the actual publication date and promote the approved release before opening signup.
- [ ] Confirm platform scope. The existing catalog has original music, skills tasks, educational games and animated short clips. Individual service booking, service checkout and live language chat are still unavailable. Keep their availability disclosures and the virtual TunePoints explanation.
- [x] Checked the live homepage at 320, 375, 768, 1024 and 1440 pixels. The carousel and FAQ responded, and no horizontal overflow was observed. Verified public pricing, anonymous administrator redirects and private media denial. The production webhook returned 503 while checkout is disabled.
- [ ] Final browser review after policy approval and candidate promotion. Verify Terms and Privacy, catalog copy, support, public registration and the authenticated Premium streaming journey under the approved launch settings.
- [ ] Confirm project ownership, backups, recovery, error alerts, rules for customer support, and the last known good deployment. Obtain sign-off before promoting the reviewed build and opening the launch flags. For rollback, close signup and checkout, preserve reconciliation for existing payments and roll back the application rather than resetting either database.

### Registration cutover sequence

1. Confirm upgraded commercial hosting and an owner-approved launch window. Obtain approval to detach the temporary deny-by-default Auth hook in that window. Keep email verification on, anonymous sign-ins off, and both Paystack modes off throughout this sequence.
2. Set `TUVENAA_POLICY_PUBLICATION_DATE` on the Production build to the planned first public publication date with signup closed. Verify both rendered pages show that date. Rebuild before promotion if the cutover moves to a different Lagos calendar day. The matching version 1.0 trigger is already installed. For future policy revisions, coordinate the displayed version, signup metadata and database acceptance trigger. Preserve prior acceptance records.
3. Rebuild the policy-approved candidate with Production variables and no domain assignment. Check the protected candidate and production preflight. Promote it to `tuvenaa.com` with both signup gates closed and verify TLS, routes, policy copy, owner access and rollback deployment.
4. Stage the signup-enabled build without domain assignment. In Supabase, verify canonical Site URL and redirects, email confirmation, custom SMTP, link expiry, rate limits, RLS and the role and reward triggers. Detach the prelaunch hook only after explicit launch authorization, keeping provider signup closed until the approved opening. Retain the empty hook schema until the launch smoke test passes to preserve a recovery option.
5. At the approved opening, promote the signup-enabled build and verify the canonical public form. Open provider signup last. Perform one owner-authorized registration on the canonical domain. Confirm Resend delivery, email verification, Free customer access, exactly one 20-point welcome reward, Premium denial and administrator denial. Check password recovery and watch email errors. Live billing stays closed until the separate merchant acceptance.
6. If a launch check fails, close provider signup first, restore the signup-closed deployment and reattach the empty hook if needed. Confirm that registration is closed and that existing sign-in, payment restrictions and customer data remain intact.
