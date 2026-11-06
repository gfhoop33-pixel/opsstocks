import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, ArrowDownToLine, ArrowUpFromLine, LineChart, UserCog, LifeBuoy, Shield, LogOut, Bell, PiggyBank } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/brand";
import { useRoles } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Dashboard — Ops Stock" }, { name: "robots", content: "noindex" }] }),
  component: AppShell,
});

const items = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/app/invest", label: "Invest", icon: LineChart },
  { to: "/app/deposit", label: "Deposit", icon: ArrowDownToLine },
  { to: "/app/withdraw", label: "Withdraw", icon: ArrowUpFromLine },
  { to: "/app/retirement", label: "Retirement", icon: PiggyBank },
  { to: "/app/settings", label: "Profile & security", icon: UserCog },
  { to: "/app/support", label: "Support", icon: LifeBuoy },
] as const;

function AppShell() {
  const { user } = Route.useRouteContext();
  const { isStaff } = useRoles(user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const unread = useQuery({
    queryKey: ["notifications", user.id, "unread"],
    queryFn: async () => (await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0,
  });
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  const initial = (user.email ?? "?")[0]?.toUpperCase();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-sidebar p-5 md:flex">
        <div className="px-2 py-1"><Logo onNavy /></div>
        <p className="eyebrow mt-10 px-3 text-sidebar-foreground/50">Menu</p>
        <nav className="mt-3 flex-1 space-y-1">
          {items.map((i) => (
            <Link key={i.to} to={i.to} activeOptions={{ exact: "exact" in i }}
              className="group flex items-center gap-3 rounded-full px-4 py-2.5 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "!bg-accent !text-accent-foreground font-medium" }}>
              <i.icon className="h-4 w-4" />{i.label}
            </Link>
          ))}
          {isStaff && (
            <Link to="/admin" className="mt-6 flex items-center gap-3 rounded-full border border-sidebar-border px-4 py-2.5 text-sm text-sidebar-foreground hover:bg-sidebar-accent">
              <Shield className="h-4 w-4 text-sidebar-primary" />Administration
            </Link>
          )}
        </nav>
        <div className="rounded-2xl bg-sidebar-accent p-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">{initial}</span>
            <p className="min-w-0 truncate text-xs text-sidebar-foreground">{user.email}</p>
          </div>
          <button onClick={signOut} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-sidebar-border py-2 text-xs text-sidebar-foreground hover:bg-sidebar">
            <LogOut className="h-3.5 w-3.5" />Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0 pb-24 md:pb-0">
        <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
            <div className="md:hidden"><Logo /></div>
            <p className="hidden text-sm text-muted-foreground md:block">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
            <div className="flex items-center gap-2">
              {isStaff && <Link to="/admin" className="rounded-full border bg-card px-3 py-1.5 text-xs md:hidden">Admin</Link>}
              <Link to="/app" aria-label="Notifications" className="relative grid h-10 w-10 place-items-center rounded-full border bg-card hover:bg-secondary">
                <Bell className="h-4 w-4" />
                {!!unread.data && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />}
              </Link>
              <Link to="/app/settings" className="grid h-10 w-10 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{initial}</Link>
              <button onClick={signOut} aria-label="Sign out" className="grid h-10 w-10 place-items-center rounded-full border bg-card md:hidden"><LogOut className="h-4 w-4" /></button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-10"><Outlet /></main>
      </div>
      <nav className="fixed inset-x-3 bottom-3 z-30 grid grid-cols-7 rounded-full bg-navy p-1.5 shadow-lg md:hidden">
        {items.map((i) => (
          <Link key={i.to} to={i.to} activeOptions={{ exact: "exact" in i }} aria-label={i.label}
            className="flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] text-navy-muted"
            activeProps={{ className: "!bg-accent !text-accent-foreground" }}>
            <i.icon className="h-4 w-4" />{i.label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
