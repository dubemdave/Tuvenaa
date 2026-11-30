"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { adminPost } from "@/lib/admin-client";
import { membershipAmountKobo } from "@/lib/payments/model";

export function AdminManualTransferControl({ customerId }: { customerId: string }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const amount = `₦${(membershipAmountKobo / 100).toLocaleString("en-NG")}`;

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await adminPost("/api/admin/memberships/manual-transfer", {
        customerId,
        bankReference: fields.get("bankReference"),
        note: fields.get("note"),
        confirmed: fields.get("confirmed") === "yes",
      });
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Check membership history before trying again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="admin-stacked-form mt-5" onSubmit={confirm} aria-busy={busy} method="post">
      <h3 className="font-semibold">Confirm manual bank transfer</h3>
      <p className="admin-muted text-sm">Only activate after matching the customer’s receipt to an actual {amount} credit in the business bank account. Do not rely on a receipt alone. Check for existing payment activity first.</p>
      <fieldset disabled={busy} className="grid gap-3">
        <label>Bank transaction reference
          <input name="bankReference" type="text" required minLength={6} maxLength={120} pattern={"[A-Za-z0-9._\\/\\-]{6,120}"} autoComplete="off" />
        </label>
        <label>Verification note
          <textarea name="note" rows={3} minLength={5} maxLength={300} required placeholder="How the received credit was matched to this customer" />
        </label>
        <label className="admin-checkbox text-sm">
          <input type="checkbox" name="confirmed" value="yes" required className="mt-1 accent-amber-300" />
          I verified the exact {amount} credit in the bank account and confirm it belongs to this customer.
        </label>
      </fieldset>
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Confirming…" : "Confirm transfer and activate Premium"}</button>
      {message && <p role="alert" className="admin-error">{message}</p>}
    </form>
  );
}
