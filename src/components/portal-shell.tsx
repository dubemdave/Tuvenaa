import { LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { PortalNavigation } from "@/components/portal-navigation";
import { signOut } from "@/lib/account/actions";
import type { ApplicationRole } from "@/lib/supabase/database";
import "./portal.css";

export function PortalShell({ children, role }: { children: React.ReactNode; role: ApplicationRole }) {
  return (
    <div className="portal-frame">
      <header className="portal-sidebar">
        <Brand />
        <PortalNavigation administrator={role === "administrator"} />
        <form action={signOut} className="portal-logout">
          <button type="submit"><LogOut size={19} aria-hidden="true" /> Log out</button>
        </form>
      </header>
      <main id="main" tabIndex={-1} className="portal-main">{children}</main>
    </div>
  );
}
