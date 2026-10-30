import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, ArrowDownToLine, ArrowUpFromLine, LineChart, UserCog, LifeBuoy, Shield, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/brand";
import { useRoles } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Dashboard — Ops Stock" }, { name: "robots", content: "noindex" }] }),
  component: AppShell,
});

const items = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/app/deposit", label: "Deposit", icon: ArrowDownToLine },
  { to: "/app/withdraw", label: "Withdraw", icon: ArrowUpFromLine },
  { to: "/app/invest", label: "Invest", icon: LineChart },
  { to: "/app/settings", label: "Profile & security", icon: UserCog },
  { to: "/app/support", label: "Support", icon: LifeBuoy },
] as const;

function AppShell() {
  const { user } = Route.useRouteContext();
  const { isStaff } = useRoles(user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <aside className="hidden flex-col bg-sidebar p-4 md:flex">
        <div className="px-2 py-2"><Logo onNavy /></div>
        <nav className="mt-8 flex-1 space-y-1">
          {items.map((i) => (
            <Link key={i.to} to={i.to} activeOptions={{ exact: "exact" in i }}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}>
              <i.icon className="h-4 w-4" />{i.label}
            </Link>
          ))}
          {isStaff && (
            <Link to="/admin" className="mt-4 flex items-center gap-3 rounded-md border border-sidebar-border px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent">
              <Shield className="h-4 w-4 text-sidebar-primary" />Administration
            </Link>
          )}
        </nav>
        <div className="border-t border-sidebar-border pt-4">
          <p className="truncate px-3 text-xs text-sidebar-foreground/70">{user.email}</p>
          <button onClick={signOut} className="mt-2 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent">
            <LogOut className="h-4 w-4" />Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0 pb-20 md:pb-0">
        <header className="flex items-center justify-between bg-navy px-4 py-3 md:hidden">
          <Logo onNavy />
          <div className="flex items-center gap-3">
            {isStaff && <Link to="/admin" className="text-xs text-navy-foreground">Admin</Link>}
            <button onClick={signOut} aria-label="Sign out" className="text-navy-foreground"><LogOut className="h-4 w-4" /></button>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-10"><Outlet /></main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card md:hidden">
        {items.map((i) => (
          <Link key={i.to} to={i.to} activeOptions={{ exact: "exact" in i }}
            className="flex flex-col items-center gap-1 py-2 text-[10px] text-muted-foreground"
            activeProps={{ className: "text-accent" }}>
            <i.icon className="h-4 w-4" />{i.label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
    </div>
  );
}
