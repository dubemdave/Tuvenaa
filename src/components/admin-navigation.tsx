"use client";

import { Activity, ClipboardCheck, ClipboardList, CreditCard, Gem, LayoutDashboard, LogOut, Menu, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { signOut } from "@/lib/account/actions";
import { Brand } from "@/components/brand";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/activities", label: "Activities", icon: Activity },
  { href: "/admin/submissions", label: "Submissions", icon: ClipboardCheck },
  { href: "/admin/memberships", label: "Memberships", icon: Gem },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/audit", label: "Audit History", icon: ClipboardList },
] as const;

function WorkspaceLinks({ close }: { close?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="admin-links" aria-label="Administrator navigation">
      {links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
        return (
          <Link href={href} key={href} aria-current={active ? "page" : undefined} onClick={close}>
            <Icon size={19} aria-hidden="true" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

function WorkspaceFooter() {
  return (
    <div className="admin-nav-footer">
      <Link href="/dashboard">Customer dashboard</Link>
      <form action={signOut}>
        <button type="submit"><LogOut size={18} aria-hidden="true" /> Log out</button>
      </form>
    </div>
  );
}

export function AdminNavigation() {
  const drawer = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <aside className="admin-sidebar">
        <Brand />
        <WorkspaceLinks />
        <WorkspaceFooter />
      </aside>
      <div className="admin-mobile-header">
        <Brand />
        <button type="button" ref={openButton} className="admin-icon-button" aria-label="Open administrator menu" aria-haspopup="dialog" onClick={() => {
          drawer.current?.showModal();
          closeButton.current?.focus();
        }}><Menu size={22} aria-hidden="true" /></button>
      </div>
      <dialog
        ref={drawer}
        className="admin-drawer"
        aria-labelledby="admin-drawer-title"
        onClose={() => openButton.current?.focus()}
        onClick={(event) => { if (event.target === event.currentTarget) drawer.current?.close(); }}
      >
        <div className="admin-drawer-body">
          <div className="admin-drawer-head">
            <strong id="admin-drawer-title">Administrator workspace</strong>
            <button ref={closeButton} type="button" className="admin-icon-button" aria-label="Close administrator menu" onClick={() => drawer.current?.close()}>
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          <WorkspaceLinks close={() => drawer.current?.close()} />
          <WorkspaceFooter />
        </div>
      </dialog>
    </>
  );
}
