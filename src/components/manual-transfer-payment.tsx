"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Copy, Info, Wallet } from "lucide-react";
import type { ManualTransferDetails } from "@/lib/payments/manual-transfer";
import styles from "./manual-transfer-payment.module.css";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      // Older mobile/in-app browsers may not expose the Clipboard API.
      // Fall back to a temporary selectable field and report the actual outcome.
      const field = document.createElement("textarea");
      field.value = value;
      field.readOnly = true;
      field.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      const previous = document.activeElement;
      document.body.appendChild(field);
      try {
        field.select();
        field.setSelectionRange(0, field.value.length);
        setStatus(document.execCommand("copy") ? "copied" : "failed");
      } catch {
        setStatus("failed");
      } finally {
        field.remove();
        if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
      }
    }
  }

  return (
    <div className={styles.copyArea}>
      <button type="button" className={styles.copyButton} onClick={copy} aria-label={`Copy ${label}`}>
        {status === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        {status === "copied" ? "Copied" : "Copy"}
      </button>
      <span role="status" className={status === "failed" ? styles.copyError : styles.srOnly}>
        {status === "copied" ? `${label} copied to the clipboard.` : status === "failed" ? "Select the value to copy manually." : ""}
      </span>
    </div>
  );
}

export function ManualTransferPayment({ details }: { details: ManualTransferDetails }) {
  const amount = String(details.amountKobo / 100);
  const displayAmount = `₦${Number(amount).toLocaleString("en-NG")}`;
  const fields = [
    { label: "Amount to pay", value: displayAmount, copy: amount },
    { label: "Bank name", value: details.bankName, copy: details.bankName },
    { label: "Account number", value: details.accountNumber, copy: details.accountNumber },
    { label: "Account name", value: details.accountName, copy: details.accountName },
  ];

  return (
    <section className={styles.payment} aria-labelledby="manual-transfer-title">
      <header className={styles.header}>
        <div className={styles.wallet}><Wallet size={33} strokeWidth={2} aria-hidden="true" /></div>
        <p className={styles.eyebrow}>Manual bank transfer</p>
        <h1 id="manual-transfer-title">Pay for <span>Tuvenaa Premium</span></h1>
        <p className={styles.subtitle}>An administrator will activate Premium after verifying your transfer.</p>
      </header>

      <div className={styles.instructions}>
        <Info size={22} aria-hidden="true" />
        <p>Review the <Link href="/terms">Terms of Use and refund policy</Link> and the <Link href="/privacy">Privacy Notice</Link> before transferring the exact amount below. If you already started Paystack checkout, check its status before making a transfer.</p>
      </div>

      <h2 className={styles.sectionTitle}>Account details</h2>
      <ul className={styles.details} aria-label="Account details">
        {fields.map(field => (
          <li key={field.label} className={styles.row}>
            <div className={styles.field}>
              <p className={styles.label}>{field.label}</p>
              <p className={styles.value}>{field.value}</p>
            </div>
            <CopyButton label={field.label} value={field.copy} />
          </li>
        ))}
      </ul>

      <p className={styles.confirmation} id="manual-transfer-confirmation">Select <strong>I have paid</strong> to open Telegram and share your receipt with support. Keep passwords, PINs and verification codes private.</p>
      <a className={styles.paidButton} href={details.supportUrl} rel="noreferrer" aria-describedby="manual-transfer-confirmation">
        <CircleCheck size={22} aria-hidden="true" /> I have paid
      </a>
      <p className={styles.disclosure}>This is the one-time Premium membership fee. Individual service fees are separate. Pay once using one payment method.</p>
    </section>
  );
}
