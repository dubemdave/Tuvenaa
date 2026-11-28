import { AudioLines } from "lucide-react";
import Link from "next/link";

export function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link className="brand" href="/" aria-label="Tuvenaa home" onClick={onNavigate}>
      <span className="brand-icon"><AudioLines size={19} aria-hidden="true" /></span>
      tuvenaa<span className="brand-dot">.</span>
    </Link>
  );
}
