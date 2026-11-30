import Link from "next/link";
import { Brand } from "@/components/brand";
import { SupportLink } from "@/components/support-link";
import { navigation } from "@/lib/site-content";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-main">
          <div><Brand /><p>Discover. Participate. Progress.</p></div>
          <nav aria-label="Footer navigation" className="footer-links">
            {navigation.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
            <SupportLink label="Support" />
            <Link href="/terms">Terms of Use</Link>
            <Link href="/privacy">Privacy Notice</Link>
          </nav>
        </div>
        <div className="footer-end">
          <span>© {new Date().getFullYear()} Tuvenaa</span>
          <span>TunePoints are virtual and have no monetary value.</span>
        </div>
      </div>
    </footer>
  );
}
