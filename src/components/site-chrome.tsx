import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./brand";
import { Button } from "./ui/button";
import { useUser } from "@/lib/session";

const nav = [
  { to: "/markets", label: "Markets" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/security", label: "Security" },
] as const;

export function SiteHeader() {
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 bg-navy/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo onNavy />
        <nav className="hidden items-center gap-8 md:flex">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="text-sm text-navy-muted hover:text-navy-foreground" activeProps={{ className: "text-navy-foreground" }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <Button variant="onNavy" size="sm" asChild><Link to="/app">Open dashboard</Link></Button>
          ) : (
            <>
              <Button variant="navyOutline" size="sm" asChild><Link to="/auth">Log in</Link></Button>
              <Button variant="accent" size="sm" asChild><Link to="/auth" search={{ mode: "signup" }}>Open account</Link></Button>
            </>
          )}
        </div>
        <button className="text-navy-foreground md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-navy-border px-5 pb-5 md:hidden">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="block py-3 text-navy-foreground">{n.label}</Link>
          ))}
          <div className="mt-3 flex gap-2">
            {user ? (
              <Button variant="onNavy" className="flex-1" asChild><Link to="/app">Dashboard</Link></Button>
            ) : (
              <>
                <Button variant="navyOutline" className="flex-1" asChild><Link to="/auth">Log in</Link></Button>
                <Button variant="accent" className="flex-1" asChild><Link to="/auth" search={{ mode: "signup" }}>Open account</Link></Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            Ops Stock provides account services for digital assets and equities. Trades are routed only to authorized execution providers. Investing involves risk, including loss of principal.
          </p>
        </div>
        <div className="text-sm">
          <p className="eyebrow text-muted-foreground">Platform</p>
          <div className="mt-3 space-y-2">
            <Link to="/markets" className="block hover:text-accent-ink">Markets</Link>
            <Link to="/how-it-works" className="block hover:text-accent-ink">How it works</Link>
            <Link to="/security" className="block hover:text-accent-ink">Security</Link>
          </div>
        </div>
        <div className="text-sm">
          <p className="eyebrow text-muted-foreground">Account</p>
          <div className="mt-3 space-y-2">
            <Link to="/auth" className="block hover:text-accent-ink">Log in</Link>
            <Link to="/auth" search={{ mode: "signup" }} className="block hover:text-accent-ink">Open account</Link>
          </div>
        </div>
      </div>
      <div className="border-t py-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Ops Stock. Market data is indicative and provided by third parties.</div>
    </footer>
  );
}
