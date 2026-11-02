import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/brand";
import { useCryptoMarkets, COINGECKO_IDS } from "@/lib/market";
import { useStockQuotes } from "@/lib/stocks";
import { fmtUsd, fmtDate, errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/invest")({ component: Invest });

function Invest() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [cls, setCls] = useState<"crypto" | "stock">("crypto");
  const [code, setCode] = useState("BTC");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const markets = useCryptoMarkets();
  const assets = useQuery({
    queryKey: ["assets"],
    queryFn: async () => (await supabase.from("assets").select("*").eq("is_active", true).order("code")).data ?? [],
  });
  const watch = useQuery({
    queryKey: ["watchlist", user.id],
    queryFn: async () => (await supabase.from("watchlist").select("asset_code")).data?.map((w) => w.asset_code) ?? [],
  });
  const requests = useQuery({
    queryKey: ["my-inv", user.id],
    queryFn: async () => (await supabase.from("investment_requests").select("*").eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [],
  });

  const list = (assets.data ?? []).filter((a) => a.asset_class === cls);
  const stockQ = useStockQuotes((assets.data ?? []).filter((a) => a.asset_class === "stock").map((a) => a.code));
  const market = markets.data?.find((m) => m.id === COINGECKO_IDS[code]);
  const sq = stockQ.data?.find((q) => q.code === code);
  const series = cls === "stock" ? (sq?.closes ?? []) : (market?.sparkline_in_7d?.price ?? []);
  const chart = series.map((v, i, arr) => ({
    t: new Date(Date.now() - (arr.length - i) * 3600_000).toLocaleDateString("en-US", { weekday: "short" }),
    v,
  }));

  async function toggleWatch(c: string) {
    if (watch.data?.includes(c)) await supabase.from("watchlist").delete().eq("asset_code", c).eq("user_id", user.id);
    else await supabase.from("watchlist").insert({ asset_code: c, user_id: user.id });
    qc.invalidateQueries({ queryKey: ["watchlist"] });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!(amt >= 10)) { toast.error("Minimum request is $10"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("submit_investment_request", { _asset: code, _side: side, _amount: amt, _note: "" });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Request submitted for routing");
    setAmount("");
    qc.invalidateQueries({ queryKey: ["my-inv"] });
  }

  const executed = (requests.data ?? []).filter((r) => r.status === "completed");

  return (
    <>
      <PageTitle title="Invest" sub="Requests are routed to authorized brokers and exchanges. Positions are recorded only after confirmed execution." />
      <Tabs value={cls} onValueChange={(v) => { setCls(v as "crypto" | "stock"); setCode(v === "crypto" ? "BTC" : "AAPL"); }}>
        <TabsList><TabsTrigger value="crypto">Crypto</TabsTrigger><TabsTrigger value="stock">Stocks</TabsTrigger></TabsList>
      </Tabs>
      <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <Panel title="Assets">
          <div className="divide-y">
            {list.map((a) => {
              const m = markets.data?.find((x) => x.id === COINGECKO_IDS[a.code]);
              const p = a.asset_class === "stock" ? stockQ.data?.find((x) => x.code === a.code)?.price : m?.current_price;
              return (
                <div key={a.code} className={`flex items-center justify-between px-4 py-3 ${code === a.code ? "bg-secondary" : "hover:bg-secondary/60"}`}>
                  <button className="flex-1 text-left" onClick={() => setCode(a.code)}>
                    <p className="text-sm font-medium">{a.code}</p>
                    <p className="text-xs text-muted-foreground">{a.name}</p>
                  </button>
                  <span className="num mr-3 text-xs">{p ? fmtUsd(p) : "—"}</span>
                  <button aria-label="Watchlist" onClick={() => toggleWatch(a.code)}>
                    <Star className={`h-4 w-4 ${watch.data?.includes(a.code) ? "fill-warning text-warning" : "text-muted-foreground"}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel title={`${code} · ${cls === "stock" ? "5 day" : "7 day"}${cls === "stock" && sq ? " · " + fmtUsd(sq.price) : market ? " · " + fmtUsd(market.current_price) : ""}`}>
            <div className="h-64 p-4">
              {chart.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart}>
                    <XAxis dataKey="t" tick={{ fontSize: 11 }} interval={cls === "stock" ? 7 : 24} stroke="var(--muted-foreground)" />
                    <YAxis domain={["dataMin", "dataMax"]} tick={{ fontSize: 11 }} width={70} stroke="var(--muted-foreground)" tickFormatter={(v) => fmtUsd(v)} />
                    <Tooltip formatter={(v: number) => fmtUsd(v)} />
                    <Area dataKey="v" stroke="var(--chart-1)" fill="var(--accent)" fillOpacity={0.25} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <div className="grid h-full place-items-center text-sm text-muted-foreground">Chart unavailable</div>}
            </div>
          </Panel>
          <Panel title="Place an investment request">
            <form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={side === "buy" ? "accent" : "outline"} onClick={() => setSide("buy")}>Buy</Button>
                <Button type="button" size="sm" variant={side === "sell" ? "destructive" : "outline"} onClick={() => setSide("sell")}>Sell</Button>
              </div>
              <div className="flex-1 space-y-1.5"><Label>Amount (USD)</Label><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="100" /><div className="flex gap-1.5 pt-1">{[50, 100, 250, 1000].map((p) => <button type="button" key={p} onClick={() => setAmount(String(p))} className={`rounded-full border px-3 py-1 text-xs ${amount === String(p) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}>${p}</button>)}</div></div>
              <Button disabled={busy}>Submit {side} {code}</Button>
            </form>
          </Panel>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Executed orders">
          {!executed.length ? <Empty>No confirmed executions yet.</Empty> : executed.map((r) => (
            <div key={r.id} className="flex justify-between border-b px-5 py-3 text-sm last:border-0">
              <span className="capitalize">{r.side} {r.asset_code}</span>
              <span className="num">{fmtUsd(Number(r.amount_usd))} · ref {r.provider_reference}</span>
            </div>
          ))}
        </Panel>
        <Panel title="Request history">
          {!requests.data?.length ? <Empty>No investment requests yet.</Empty> : requests.data.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b px-5 py-3 text-sm last:border-0">
              <div><p className="capitalize">{r.side} {r.asset_code} · <span className="num">{fmtUsd(Number(r.amount_usd))}</span></p><p className="text-xs text-muted-foreground">{fmtDate(r.created_at)}</p></div>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </Panel>
      </div>
    </>
  );
}
