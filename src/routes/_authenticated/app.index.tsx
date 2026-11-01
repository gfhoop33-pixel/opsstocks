import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, PieChart, Pie, Cell } from "recharts";
import { ArrowDownToLine, ArrowUpFromLine, LineChart, LifeBuoy, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/brand";
import { useCryptoMarkets, priceFor, COINGECKO_IDS } from "@/lib/market";
import { fmtAmount, fmtUsd, fmtDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/")({
  component: Overview,
});

const PIE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function Overview() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const markets = useCryptoMarkets();
  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user.id).single()).data,
  });
  const balances = useQuery({
    queryKey: ["balances", user.id],
    queryFn: async () => (await supabase.from("account_balances").select("*").eq("user_id", user.id)).data ?? [],
  });
  const ledger = useQuery({
    queryKey: ["my-ledger", user.id],
    queryFn: async () =>
      (await supabase.from("ledger_entries").select("id, account, asset_code, debit, credit, created_at, ledger_transactions(kind)")
        .eq("user_id", user.id).order("id", { ascending: false }).limit(15)).data ?? [],
  });
  const notes = useQuery({
    queryKey: ["notifications", user.id],
    queryFn: async () => (await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(8)).data ?? [],
  });

  const holdings = (balances.data ?? []).map((b) => {
    const qty = Number(b.available) + Number(b.reserved);
    const p = priceFor(markets.data, b.asset_code!);
    return { code: b.asset_code!, qty, value: p ? qty * p : 0, priced: !!p };
  });
  const total = holdings.reduce((s, h) => s + h.value, 0);

  // Indicative 7-day value of CURRENT holdings, from public price history. Not a record of past balances.
  const series = useMemo(() => {
    const ms = markets.data;
    if (!ms || !holdings.length) return [];
    const lines = holdings.map((h) => ({ h, prices: ms.find((m) => m.id === COINGECKO_IDS[h.code])?.sparkline_in_7d?.price ?? [] }));
    const len = Math.max(0, ...lines.map((l) => l.prices.length));
    if (!len) return [];
    const step = Math.max(1, Math.floor(len / 56));
    const out: { t: number; v: number }[] = [];
    for (let i = 0; i < len; i += step) {
      const v = lines.reduce((s, l) => s + (l.prices.length ? l.h.qty * (l.prices[Math.min(i, l.prices.length - 1)] ?? 0) : 0), 0);
      out.push({ t: Date.now() - (len - 1 - i) * 3600_000, v });
    }
    return out;
  }, [markets.data, balances.data]);
  const change = series.length > 1 ? series[series.length - 1]!.v - series[0]!.v : 0;
  const changePct = series.length > 1 && series[0]!.v ? (change / series[0]!.v) * 100 : 0;

  async function markRead() {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  const kyc = profile.data?.kyc_status;
  const first = profile.data?.full_name?.split(" ")[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const alloc = holdings.filter((h) => h.value > 0);

  return (
    <>
      <PageTitle title={`${greet}${first ? ", " + first : ""}`} sub="Here's how your portfolio is doing today." />
      {kyc && kyc !== "approved" && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">Identity verification <StatusBadge status={kyc} /> — required before withdrawals.</p>
          <Button size="sm" variant="outline" asChild><Link to="/app/settings">Complete verification</Link></Button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-[28px] bg-navy p-6 text-navy-foreground md:p-8 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-navy-muted">Total portfolio value</p>
              <p className="num mt-2 text-4xl font-medium md:text-5xl">{fmtUsd(total)}</p>
              {series.length > 1 && (
                <span className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${change >= 0 ? "bg-accent text-accent-foreground" : "bg-loss/20 text-navy-foreground"}`}>
                  {change >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {fmtUsd(Math.abs(change))} ({changePct.toFixed(2)}%) · 7 days
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="accent" size="sm" asChild><Link to="/app/deposit"><ArrowDownToLine />Deposit</Link></Button>
              <Button variant="navyOutline" size="sm" asChild><Link to="/app/withdraw"><ArrowUpFromLine />Withdraw</Link></Button>
            </div>
          </div>
          <div className="mt-6 h-56 md:h-64">
            {series.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="t" hide />
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  <Tooltip cursor={{ stroke: "var(--navy-border)" }}
                    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--foreground)", fontSize: 12 }}
                    labelFormatter={(t) => new Date(Number(t)).toLocaleString(undefined, { weekday: "short", hour: "numeric" })}
                    formatter={(v) => [fmtUsd(Number(v)), "Value"]} />
                  <Area type="monotone" dataKey="v" stroke="var(--accent)" strokeWidth={2} fill="url(#pv)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center rounded-2xl border border-dashed border-navy-border text-sm text-navy-muted">
                {holdings.length ? "Loading market history…" : "Your performance chart appears after your first deposit."}
              </div>
            )}
          </div>
          <p className="mt-3 text-[11px] text-navy-muted">Indicative: current holdings valued at public market prices over the last 7 days.</p>
        </section>

        <Panel title="Allocation">
          {!alloc.length ? <Empty>No priced holdings yet.</Empty> : (
            <div className="px-6 pb-6">
              <div className="relative mx-auto h-44 w-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={alloc} dataKey="value" nameKey="code" innerRadius={58} outerRadius={80} paddingAngle={2} stroke="none">
                      {alloc.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div><p className="text-[11px] text-muted-foreground">Assets</p><p className="num text-xl">{alloc.length}</p></div>
                </div>
              </div>
              <div className="mt-4 space-y-2.5">
                {alloc.map((h, i) => (
                  <div key={h.code} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE[i % PIE.length] }} />{h.code}</span>
                    <span className="num text-muted-foreground">{((h.value / total) * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { to: "/app/deposit", label: "Deposit funds", icon: ArrowDownToLine },
          { to: "/app/withdraw", label: "Withdraw", icon: ArrowUpFromLine },
          { to: "/app/invest", label: "New investment", icon: LineChart },
          { to: "/app/support", label: "Get support", icon: LifeBuoy },
        ].map((a) => (
          <Link key={a.to} to={a.to} className="card-surface group flex items-center gap-3 p-4 hover:-translate-y-0.5">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-secondary group-hover:bg-accent"><a.icon className="h-4 w-4" /></span>
            <span className="text-sm font-medium">{a.label}</span>
          </Link>
        ))}
      </div>

      <div className="mt-5">
        <Panel title="Holdings">
          {!balances.data?.length ? (
            <Empty>No funds yet. Make a deposit to get started.</Empty>
          ) : (
            <div className="px-2 pb-2">
              <div className="grid grid-cols-3 px-4 py-2 text-[11px] uppercase tracking-wider text-muted-foreground sm:grid-cols-4">
                <span>Asset</span><span className="text-right">Available</span><span className="hidden text-right sm:block">Reserved</span><span className="text-right">Value</span>
              </div>
              {balances.data.map((b) => {
                const h = holdings.find((x) => x.code === b.asset_code);
                return (
                  <div key={b.asset_code} className="grid grid-cols-3 items-center rounded-xl px-4 py-3.5 text-sm hover:bg-secondary sm:grid-cols-4">
                    <span className="flex items-center gap-3 font-medium">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-[11px] font-semibold">{b.asset_code?.slice(0, 3)}</span>{b.asset_code}
                    </span>
                    <span className="num text-right">{fmtAmount(b.available)}</span>
                    <span className="num hidden text-right text-muted-foreground sm:block">{fmtAmount(b.reserved)}</span>
                    <span className="num text-right">{h?.priced ? fmtUsd(h.value) : "—"}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Recent activity">
          {!ledger.data?.length ? <Empty>No ledger activity yet.</Empty> : (
            <div className="px-2 pb-2">
              {ledger.data.map((e) => {
                const amt = Number(e.credit) - Number(e.debit);
                return (
                  <div key={e.id} className="flex items-center justify-between rounded-xl px-4 py-3 text-sm hover:bg-secondary">
                    <div className="flex items-center gap-3">
                      <span className={`grid h-9 w-9 place-items-center rounded-full ${amt >= 0 ? "bg-accent/40" : "bg-secondary"}`}>
                        {amt >= 0 ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </span>
                      <div>
                        <p className="capitalize">{(e.ledger_transactions as { kind: string } | null)?.kind.replace(/_/g, " ")}</p>
                        <p className="text-xs text-muted-foreground">{e.account.replace("user_", "")} · {fmtDate(e.created_at)}</p>
                      </div>
                    </div>
                    <span className={`num ${amt >= 0 ? "text-gain" : "text-loss"}`}>{amt >= 0 ? "+" : ""}{fmtAmount(amt)} {e.asset_code}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel title="Notifications" action={notes.data?.some((n) => !n.read_at) ? <button onClick={markRead} className="text-xs font-medium text-accent-ink hover:underline">Mark all read</button> : null}>
          {!notes.data?.length ? <Empty>You're all caught up.</Empty> : (
            <div className="px-2 pb-2">
              {notes.data.map((n) => (
                <div key={n.id} className="flex gap-3 rounded-xl px-4 py-3 text-sm hover:bg-secondary">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? "bg-border" : "bg-accent-ink"}`} />
                  <div className="min-w-0">
                    <p className={n.read_at ? "" : "font-semibold"}>{n.title}</p>
                    {n.body && <p className="mt-0.5 break-all text-xs text-muted-foreground">{n.body}</p>}
                    <p className="mt-1 text-[11px] text-muted-foreground">{fmtDate(n.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
