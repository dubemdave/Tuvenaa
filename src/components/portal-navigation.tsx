"use client";

import { Compass, Gem, LayoutDashboard, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const customerLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/activities", label: "Activities", icon: Compass },
  { href: "/dashboard/membership", label: "Membership", icon: Gem },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
] as const;

const adminLink = { href: "/admin", label: "Admin", icon: ShieldCheck } as const;

export function PortalNavigation({ administrator }: { administrator: boolean }) {
  const pathname = usePathname();
  const links = administrator ? [...customerLinks, adminLink] : customerLinks;

  return (
    <nav className="portal-nav" aria-label="Account navigation">
      {links.map(({ href, label, icon: Icon }) => (
        <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined}>
          <Icon size={19} aria-hidden="true" /> <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
