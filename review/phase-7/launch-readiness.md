# Tuvenaa production launch runbook

## Release decision

Keep public registration and real-money checkout closed until the owner approves launch. The current domain, https://tuvenaa.com, is serving an older deployment. The approved homepage, membership copy, activity tools and Paystack return fix come from the protected `codex/activity-preview` history. Promote the reviewed release commit only after its production environment is ready.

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
- [ ] Rerun the preflight before launch. After onboarding and import, account, starter and media counts change. Test and live records must remain at zero before the first approved transaction. Both payment modes must be closed at preflight.
- [ ] After permanent administrator verification, use **Activities → Import starter drafts** to load the 16 approved activities and seven bundled media assets into the private bucket. The importer is idempotent and creates drafts. Review each draft, test private audio/video playback, and publish only approved items. Compare the imported and published counts. Confirm an ordinary Free account cannot open Premium activity detail, answer keys or private media.
- [ ] Keep the demonstration SQL in development. Do not copy accounts, submissions, TunePoints histories, test payments, test entitlements or Storage from that project. The bundled original assets are the source for production media.

## 2. Production email and Auth

- [x] Scope production Supabase Auth to the exact HTTPS origin and confirmation route. Enforce the 12-character password minimum, keep email confirmation required and keep provider signup closed. The [production Auth configuration](../../supabase/operations/production/supabase/config.jsonc) contains only the prelaunch settings managed here.
- [x] Supabase reports that custom SMTP is enabled for Resend on `smtp.resend.com` port `465`, sent as Tuvenaa from `no-reply@tuvenaa.com`. The owner confirmed that Resend verified the sending domain.
- [x] The owner confirmed click and open tracking are off for `tuvenaa.com` in Resend.
- [ ] Review SPF, DKIM and DMARC with the domain owner before launch.
- [x] Saved the signup and recovery templates on `tuvenaa-prod`. Source HTML is in [the production templates directory](../../supabase/operations/production/supabase/templates). Both links open the confirmation page and require the customer to submit that page before the token is consumed.
  - Confirm signup — `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`
  - Reset password — `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
- [ ] Review production Auth rate limits against expected traffic and SMTP quota. Leave anonymous sign-ins disabled. Configure any CAPTCHA alongside the corresponding app integration and test signup, sign-in and reset together.

### Controlled email acceptance

1. Confirm the production release is bound to the intended Supabase project. The restricted Auth hook is enabled with an empty allowlist. Use only the owner-approved test mailbox. Verify that an unlisted address is refused before adding the approved mailbox. Keep checkout closed.
2. Register once. Verify pre-confirmation sign-in fails. In Resend and the mailbox, verify one confirmation message arrived from `no-reply@tuvenaa.com` and the link goes directly to `https://tuvenaa.com/auth/confirm` with the signup type. Record only the host, path, type, delivery outcome and timestamps. Keep the token private.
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
| `TUVENAA_PAYSTACK_TEST_ENABLED` | `false`. Leave the test project reference and test keys out of Production. |
| `SUPABASE_SECRET_KEY` | Server-only `sb_secret_` key for `tuvenaa-prod`, used for payment verification |
| `TUVENAA_PAYSTACK_LIVE_PROJECT_REF` | `orwuyuucnabjmyambwan` |
| `TUVENAA_PAYSTACK_LIVE_ENABLED` | `false` |
| `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` | `false` |
| `PAYSTACK_LIVE_SECRET_KEY` | Server-only Paystack Live Mode key after merchant approval |
| `PAYSTACK_LIVE_WEBHOOK_SECRET` | Dedicated live `whsec_` signing secret if enabled in Paystack |

The Git-ignored `.env.vercel-production.local` on the setup machine holds the initial Production values and a unique recovery secret. Import it privately for **Production only**. Paystack live credentials are added after merchant approval. No Paystack browser key is required for the hosted-checkout flow. Enable Vercel system environment variables so `VERCEL_ENV` identifies Production. Build the verified candidate with `vercel deploy --prod --skip-domain` to stage Production settings while leaving the live domain on its current deployment. The canonical-host email test needs a separately approved production cutover with both public signup and live checkout closed. Keep build credentials in Vercel and record deployment IDs for the release candidate and rollback. Retain Preview deployment protection. Verify HTTPS, canonical redirects and that the intended production webhook can receive a POST from Paystack without an automation bypass.

## 4. Private administrator enrollment

The empty onboarding hook is installed and attached to production Auth. Database checks confirmed that it rejects an unknown address and that only the Auth service among application roles can call it. It has no active enrollment. The approved authentication smoke-test account stays a customer.

1. Verify SMTP first and confirm the client's identity through the existing owner channel. Keep the ordinary registration flags off while preparing enrollment. The client enters her own real profile, accepts the reviewed policies, creates her own password and confirms her own inbox.
2. Verify **Before User Created** is attached to `tuvenaa_prelaunch.before_user_created` in `tuvenaa-prod` before admitting the client. The [hook setup](../../supabase/operations/production-onboarding.sql) denies registration by default. In the trusted SQL Editor run `insert into tuvenaa_prelaunch.signup_window (email, expires_at) values ('APPROVED_EMAIL', now() + interval '2 hours');` with the exact normalized email. Keep the address out of Git.
3. Set the app and provider signup flags only for the controlled enrollment window. Confirm that the provider rejects an address outside the window before sharing the exact registration URL privately through the owner. Keep Confirm email enabled. A dashboard-created password or a bare invite omits the profile and policy acceptance required by the signup trigger.
4. After the client confirms her email, assign the administrator role only to the verified account UUID and exact email using the [existing provisioning statement](../../README.md#provision-the-initial-administrator). Have her sign in independently and open `/admin` and `/admin/payments`. Verify an ordinary customer cannot access either. Close app and provider signup again. Disable the Auth hook and remove the hook block from the prelaunch config before removing its schema. Revoke the temporary administrator role in development only after successful handover and record the decision.
5. For public launch verify no prelaunch hook is enabled or left dangling, the account is email-confirmed, and approved production policies and support details are published. Turn on public registration only with launch approval.

[Supabase Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)

## 5. Paystack acceptance and cleanup

- [x] Hosted Test Mode acceptance on 29 November 2026. Verify Transaction returned success, 650000 kobo, NGN and the test environment. Paystack recorded HTTP 200 for the actual signed success webhook on the current relay's first attempt. Supabase held one successful payment and one test entitlement. Two refreshes of the original callback both showed Successful and preserved the same entitlement timestamp. The account opened a Premium activity. The result page now accepts repeated identical references and rejects conflicts. No second payment was initiated for the retest.
- [x] Disabled the obsolete named Test Mode tunnel in Paystack and stopped the temporary hosted Preview tunnel and relay on port 3099. The earlier failed delivery remains in the provider history.
- [ ] Clear the retired Cloudflare URL from Paystack **Test Mode → Developers → API Configuration → Test Webhook URL** if it is still there. That legacy URL does not appear in the separate Webhook Endpoints API. Revoke the relay-specific bypass secret in **Vercel → Tuvenaa → Settings → Deployment Protection → Protection Bypass for Automation** and remove its ignored local file after revocation is confirmed. Leave protection and unrelated secrets in place.
- [ ] After merchant approval, save the exact live callback and webhook URLs above in Paystack Live Mode. Prefer the dedicated signing secret where offered, and verify the signed webhook and Paystack API independently. Keep the app checkout flag and database `accept_new` off. After the owner approves reconciliation setup, use a signed ping where the account supports it to check delivery without collecting money.
- [ ] After launch approval only, enable the production live integration and checkout flags and the production database live billing controls. Preserve the full regression suite. Verify the first authorized ₦6,500 transaction, NGN currency, correct account, callback, signed webhook, one entitlement, activity access and admin payment history.
- [ ] To suspend new purchases while handling existing transactions, close `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` and the production database `accept_new` flag. Keep verification active for already initiated production payments. Handle refunds and disputes through the agreed support and Paystack workflow. Automated refund and chargeback handling are outside the current implementation.

[Paystack verification](https://paystack.com/docs/payments/verify-payments/) · [Webhook signatures](https://paystack.com/docs/payments/webhooks/) · [Vercel bypass configuration](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)

## 6. Final approval and rollback

- [ ] Obtain approval for the actual terms, privacy, support and refund policy. The public documents are still labeled development versions. If text changes, version the displayed policies, signup metadata and database acceptance trigger together. Review onboarding and parental guidance with the owner before opening registration.
- [ ] Confirm platform scope. The existing catalog has original music, skills tasks, educational games and animated short clips. Individual service booking, service checkout and live language chat are still unavailable. Keep their availability disclosures and the virtual TunePoints explanation.
- [ ] Verify launch-domain pages, journeys and deployed copy on mobile, tablet and desktop. Check published activity counts, one example of each supported interaction, server-side rewards, admin/customer role separation, anonymous access, and unsigned webhook rejection once the integration is staged.
- [ ] Confirm project ownership, backups, recovery, error alerts, rules for customer support, and the last known good deployment. Obtain sign-off before promoting the reviewed build and opening the launch flags. For rollback, close signup and checkout, preserve reconciliation for existing payments and roll back the application rather than resetting either database.
