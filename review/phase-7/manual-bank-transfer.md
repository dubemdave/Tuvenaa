# Manual bank transfer — rollout and reconciliation

The Premium checkout now offers an independent manual transfer method when
explicitly enabled. It uses the existing ₦6,500 one-time membership price and
the existing validated Telegram support helper. Clicking **I have paid**
only opens Telegram; it does not create a payment, verify a transfer, or grant
any entitlement. There is no artificial payment expiration timer.

## Configure and stage (no production cutover yet)

1. Integrate the manual-transfer commit into the latest reviewed release.
   Do not replace newer policy, signup, hosting or production fixes with the
   older branch used as the development base.
2. Apply `supabase/migrations/20261130124500_manual_bank_transfer.sql` to an
   isolated scratch database for testing. Verify any not-yet-pushed migrations
   are incorporated in the correct order before applying to production.
3. Keep both manual opt-ins off when staging. Add these production-only
   variables via the existing deployment environment settings. Use the
   operator-approved beneficiary details, not values from design screenshots.

   ```dotenv
   TUVENAA_MANUAL_TRANSFER_ENABLED=false
   TUVENAA_MANUAL_TRANSFER_BANK_NAME=Kuda
   TUVENAA_MANUAL_TRANSFER_ACCOUNT_NUMBER=<operator-approved 10-digit account number>
   TUVENAA_MANUAL_TRANSFER_ACCOUNT_NAME=<operator-approved account name>
   ```

   The application requires a secure, designated non-development Supabase
   project, the configured production hostname, a production hosting context, and a valid existing Telegram URL.
   Do not copy bank account details into the public Git repository or change
   `TUVENAA_TELEGRAM_URL`. The amount comes from the existing payment model.
   Test the UI with fixture details, not by broadcasting real payment
   instructions from a test project.
4. Before accepting money, get the business owner's confirmation that the
   account is owned by the merchant, the manual-transfer instructions are
   accurate, privacy/refund/support policies are final and commercial hosting
   is compliant. Ensure the admin can match the bank credit independently.
   Have the owner approve the updated Terms and Privacy language for bank receipts and the confirmation ledger.

## Open the approved manual method

Only after the production launch decision and the applicable migration are
verified: in the production database owner's trusted SQL Editor, arm the
separate manual confirmation switch:

```sql
update tuvenaa_private.manual_transfer_environment
set enabled = true
where singleton;
```

Set `TUVENAA_MANUAL_TRANSFER_ENABLED=true` for the production app only and
redeploy the reviewed candidate. Keep existing signup and Paystack switches
unchanged. A missing migration or invalid configuration hides the manual
method. Never accept funds in an isolated development or Paystack test project.

## Administrator workflow

1. Receive the customer's receipt and Tuvenaa account identifier through the
   existing private Telegram support channel. Ask for no passwords, PINs,
   OTPs or card details.
2. Verify the actual ₦6,500 NGN bank credit independently, check the exact
   beneficiary and match it to the correct registered customer. A screenshot
   by itself is not proof of payment.
3. In **Admin → Memberships**, find the verified Free customer and open
   **Manage access**. Select **Confirm manual bank transfer**, enter the actual
   bank transaction reference and a verification note, tick the confirmation
   checkbox and submit.
4. Verify the membership is Premium and review the activation in membership
   history and the administrator audit log. The manual confirmation is stored
   separately from Paystack records. It cannot be recorded twice for the same
   customer or the same bank transaction reference. Unresolved Paystack
   transactions block manual confirmation so support can reconcile them first.
5. Do not encourage a customer who has already transferred money to make
   another payment. Resolve any dispute or refund through the agreed policy.

## Close the method / rollback

Set the app's manual transfer flag to false and redeploy to stop showing new
transfer instructions. Leave the database confirmation switch on only as
long as required to reconcile already-received transfers. When all outstanding
transfers are resolved, the database owner can set the switch to false.
Retain confirmation, membership and audit records; do not reset a database
or fabricate Paystack records. Existing Paystack controls remain independent.

## Recovery plan for the two-migration release

Keep the live deployment and both signup gates closed during the change. Record the current live deployment ID, the exact live signup trigger definition, and row counts and fingerprints before pushing. Both migrations are transactional. The new ledger defaults to disabled, and the policy migration only changes the shape of future registrations.

If either migration fails, stop and read back migration history before retrying. A failed migration rolls back its own transaction. If the first migration succeeded but the second failed, keep signup closed and resolve the second migration independently. For a regression after both apply, keep payment flags off, retain the manual ledger and audit history, and revert the application to the last healthy deployment if needed. If the old signup trigger is required, restore the captured definition in a reviewed transaction while signup is closed. Leave the optional phone column nullable so existing and future null values are preserved. Do not reset the database or delete transaction or customer records.

Record fingerprints again after the change. Changes outside the expected schema additions require investigation before any release promotion. Supabase database backups do not contain Storage object bytes. The approved starter media is retained separately in the repository and its production objects were verified against those source files. [Supabase backup and restore guidance](https://supabase.com/docs/guides/platform/backups)

## Automated checks

Run `npm run lint`, `npm run typecheck`, `npm run build`,
and `node --test tests/*.test.mjs`. Test the migration on a clean local or
disposable database, including unauthorized users, duplicate references,
unresolved Paystack payments and the disabled default. Validate the clipboard
and Telegram navigation using test fixtures on mobile, tablet and desktop.

### Release verification

- The protected candidate is `https://tuvenaa-hzutqs63k-dubem4.vercel.app`. It uses Production settings without moving `tuvenaa.com`. The app and database manual transfer switches are both off.
- A clean isolated PostgreSQL test applied all 11 migrations in order. It verified disabled defaults, administrator-only confirmation, pending Paystack payment blocking, duplicate reference and membership rejection, and one activation, membership history event and audit event. The Paystack fixture stayed unchanged.
- Browser QA used fixture beneficiary details. All four copy controls and the layout passed at 320, 375, 768 and 1440 pixels. The receipt link opened the configured Telegram destination. The fixture route was removed before staging.
- On November 30, 2026, the owner approved the two schema migrations. Applied policy acceptance first and manual transfer second in `tuvenaa-prod`. All 13 existing data fingerprints matched. All seven media objects still match their source bytes. The ledger is empty, RLS is enabled, and manual transfers, Paystack and public registration remain closed. The rollout still requires policy, hosting and go-live approval.
- Read back the Production-only bank name, account name and closed switches. The masked account number was compared against the approved local value and re-saved privately because Vercel does not reveal saved Secret values.
