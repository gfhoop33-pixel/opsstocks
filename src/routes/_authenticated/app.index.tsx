import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/brand";
import { useCryptoMarkets, priceFor } from "@/lib/market";
import { fmtAmount, fmtUsd, fmtDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/")({
  component: Overview,
});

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

  const total = (balances.data ?? []).reduce((s, b) => {
    const p = priceFor(markets.data, b.asset_code!);
    return s + (p ? (Number(b.available) + Number(b.reserved)) * p : 0);
  }, 0);

  async function markRead() {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  const kyc = profile.data?.kyc_status;
  return (
    <>
      <PageTitle title={`Welcome${profile.data?.full_name ? ", " + profile.data.full_name.split(" ")[0] : ""}`} sub="Your balances are derived from verified ledger entries." />
      {kyc && kyc !== "approved" && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">Identity verification: <StatusBadge status={kyc} /> — required before withdrawals.</p>
          <Button size="sm" variant="outline" asChild><Link to="/app/settings">Complete verification</Link></Button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl bg-navy p-6 text-navy-foreground lg:col-span-1">
          <p className="eyebrow text-navy-muted">Estimated value</p>
          <p className="num mt-3 text-3xl">{fmtUsd(total)}</p>
          <p className="mt-1 text-xs text-navy-muted">Indicative, using public market prices</p>
          <div className="mt-6 flex gap-2">
            <Button variant="accent" size="sm" asChild><Link to="/app/deposit">Deposit</Link></Button>
            <Button variant="navyOutline" size="sm" asChild><Link to="/app/withdraw">Withdraw</Link></Button>
          </div>
        </div>
        <div className="lg:col-span-2">
          <Panel title="Wallet balances">
            {!balances.data?.length ? (
              <Empty>No funds yet. Make a deposit to get started.</Empty>
            ) : (
              <div className="divide-y">
                {balances.data.map((b) => (
                  <div key={b.asset_code} className="grid grid-cols-3 px-5 py-3.5 text-sm">
                    <span className="font-medium">{b.asset_code}</span>
                    <span className="num text-right">{fmtAmount(b.available)}<span className="block text-xs text-muted-foreground">available</span></span>
                    <span className="num text-right text-muted-foreground">{fmtAmount(b.reserved)}<span className="block text-xs">reserved</span></span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Ledger activity">
          {!ledger.data?.length ? <Empty>No ledger activity yet.</Empty> : (
            <div className="divide-y">
              {ledger.data.map((e) => {
                const amt = Number(e.credit) - Number(e.debit);
                return (
                  <div key={e.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <p className="capitalize">{(e.ledger_transactions as { kind: string } | null)?.kind.replace(/_/g, " ")}</p>
                      <p className="text-xs text-muted-foreground">{e.account.replace("user_", "")} · {fmtDate(e.created_at)}</p>
                    </div>
                    <span className={`num ${amt >= 0 ? "text-gain" : "text-loss"}`}>{amt >= 0 ? "+" : ""}{fmtAmount(amt)} {e.asset_code}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel title="Notifications" action={notes.data?.some((n) => !n.read_at) ? <button onClick={markRead} className="text-xs text-accent-ink">Mark all read</button> : null}>
          {!notes.data?.length ? <Empty>You're all caught up.</Empty> : (
            <div className="divide-y">
              {notes.data.map((n) => (
                <div key={n.id} className="px-5 py-3 text-sm">
                  <p className={n.read_at ? "" : "font-semibold"}>{n.title}</p>
                  {n.body && <p className="mt-0.5 break-all text-xs text-muted-foreground">{n.body}</p>}
                  <p className="mt-1 text-[11px] text-muted-foreground">{fmtDate(n.created_at)}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
