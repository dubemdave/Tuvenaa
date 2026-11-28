"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Brand } from "@/components/brand";
import { navigation } from "@/lib/site-content";

export function Navigation() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <header className="site-header" onKeyDown={(event) => {
      if (open && event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }}>
      <div className="shell navigation">
        <Brand onNavigate={() => setOpen(false)} />
        <button ref={toggle} type="button" className="menu-toggle" aria-expanded={open} aria-controls="public-menu" aria-label={open ? "Close navigation" : "Open navigation"} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav id="public-menu" className={open ? "nav-panel is-open" : "nav-panel"} aria-label="Main navigation">
          <div className="nav-links">
            {navigation.map(({ href, label }) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}
          </div>
          <div className="nav-actions">
            <Link className="sign-in" href="/login" onClick={() => setOpen(false)}>Sign In</Link>
            <Link className="button button-primary button-small" href="/register" onClick={() => setOpen(false)}>Get Started <ArrowUpRight size={15} aria-hidden="true" /></Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
