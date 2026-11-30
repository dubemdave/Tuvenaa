# Tuvenaa Netlify release

Use the `codex/netlify-release` branch as the Netlify project's production branch. This lets the staging URL exercise the same application configuration used at cutover. The production branch setting only controls the Netlify project. The current domain remains with its existing host.

## Netlify project settings

| Setting | Value |
| --- | --- |
| Repository | `dubemdave/Tuvenaa` |
| Branch to deploy | `codex/netlify-release` |
| Base directory | Repository root (leave blank) |
| Package directory | Leave blank |
| Build command | `npm run build` |
| Publish directory | `.next` |
| Functions directory | Leave default |
| Node.js | 24, set in `netlify.toml` |
| Next.js runtime | Netlify's automatic OpenNext adapter |

Set the project's visibility to **Private** before sharing the `.netlify.app` URL. If the plan supports password protection and reviewers need access, apply it to **Production and previews**. The configured release branch is the Netlify production branch, so protecting previews alone leaves its default URL public. [Netlify deploy protection](https://docs.netlify.com/deploy/protect-deploys/) · [Next.js on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)

## Import environment variables privately

Open the Git-ignored `.env.netlify-production.local` on the setup machine. In **Project configuration → Environment variables → Add a variable → Import from a .env file**, paste its contents directly and choose **Production** only. If scope selection is available, include **Builds** and **Functions**. The production marker is a custom variable and must reach server runtime. Netlify's build-only `CONTEXT` is insufficient. Rebuild after changes.

| Variable | Value or source |
| --- | --- |
| `TUVENAA_NETLIFY_PRODUCTION` | `true` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://orwuyuucnabjmyambwan.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key for `tuvenaa-prod` |
| `TUVENAA_PRODUCTION_SUPABASE_PROJECT_REF` | `orwuyuucnabjmyambwan` |
| `TUVENAA_SITE_URL` | `https://tuvenaa.com` |
| `TUVENAA_RECOVERY_SECRET` | Unique Netlify 32-byte key in the private import file |
| `TUVENAA_TELEGRAM_URL` | `https://t.me/Tunevaverifyagency` |
| `TUVENAA_SIGNUP_ENABLED` | `false` |
| `TUVENAA_MANUAL_TRANSFER_ENABLED` | `false` |
| `TUVENAA_PAYSTACK_TEST_ENABLED` | `false` |
| `TUVENAA_PAYSTACK_LIVE_ENABLED` | `false` |
| `TUVENAA_PAYSTACK_LIVE_CHECKOUT_ENABLED` | `false` |

The initial import excludes Paystack keys, the Supabase secret key and bank account details. Auth, dashboards and private media use the Supabase publishable key and signed-in sessions under RLS. Set `TUVENAA_POLICY_PUBLICATION_DATE` in **Builds** for the approved public publication day in Lagos, using `YYYY-MM-DD`. Leave it unset for initial staging. [Netlify variable imports](https://docs.netlify.com/build/environment-variables/get-started/) · [Function environment variables](https://docs.netlify.com/build/functions/environment-variables/)

## After the first protected deploy

Verify the Netlify build log shows OpenNext. On the protected hostname, check the homepage and optimized images, Terms and Privacy, closed registration, unauthorized dashboard and admin access, and the disabled Paystack webhook. Verify existing-account sign-in, session refresh, administrator pages and private media before approving cutover. Password recovery requests, activity submissions and administrator API writes enforce the configured canonical origin. Test those operations and email link handling on Netlify after the separately approved domain cutover, with public registration and payments still closed. Keep the previous host available for rollback.
