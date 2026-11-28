"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { adminPost } from "@/lib/admin-client";

export function AdminMembershipControl({ customerId, suspended }: { customerId: string; suspended: boolean }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  async function changeAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    const reason = new FormData(form).get("reason");
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await adminPost("/api/admin/memberships", { customerId, suspended: !suspended, reason });
      form.reset();
      setMessage({ text: suspended ? "Premium access restored." : "Premium access suspended.", error: false });
      router.refresh();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Access could not be updated.", error: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="admin-stacked-form" method="post" onSubmit={changeAccess} aria-busy={busy}>
      <label>Reason for {suspended ? "restoring" : "suspending"} access
        <textarea name="reason" rows={3} minLength={5} maxLength={500} required />
      </label>
      <button type="submit" className={`button ${suspended ? "button-primary" : "button-outline"}`} disabled={busy}>
        {busy ? "Saving…" : suspended ? "Restore Premium access" : "Suspend Premium access"}
      </button>
      <p role="status" className={message?.error ? "admin-error" : "admin-success"}>{message?.text}</p>
    </form>
  );
}
