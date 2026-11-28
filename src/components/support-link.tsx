import Link from "next/link";
import { getTelegramSupportUrl } from "@/lib/support";

export function SupportLink({ className, label = "Contact Support" }: { className?: string; label?: string }) {
  const url = getTelegramSupportUrl();
  return url ? (
    <a className={className} href={url} target="_blank" rel="noopener noreferrer">{label}</a>
  ) : (
    <Link className={className} href="/#faq">Read the FAQ</Link>
  );
}
