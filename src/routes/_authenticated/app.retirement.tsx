import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PiggyBank, Lock, Unlock, CalendarClock, Link2, ArrowDownToLine, ArrowUpFromLine, FileDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, StatCard, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtUsd, fmtAmount, fmtDate, errMsg } from "@/lib/format";
import { projectBalance, requiredMonthly } from "@/lib/retirement";
import { buildRetirementStatement, downloadBlob } from "@/lib/statement";

export const Route = createFileRoute("/_authenticated/app/retirement")({
  head: () => ({ meta: [{ title: "Retirement Savings — Ops Stock" }, { name: "robots", content: "noindex" }] }),
  component: Retirement,
});

type Entry = { id: number; asset_code: string; debit: number; credit: number; created_at: string; account: string };

function useRetirement(userId: string) {
  const account = useQuery({
    queryKey: ["retirement-account", userId],
    queryFn: async () => (await supabase.from("retirement_accounts").select("*").eq("user_id", userId).maybeSingle()).data,
  });
  const entries = useQuery({
    queryKey: ["retirement-entries", userId],
    queryFn: async () => ((await supabase.from("ledger_entries").select("id, asset_code, debit, credit, created_at, account")
      .eq("user_id", userId).eq("account", "user_retirement").order("created_at", { ascending: false })).data ?? []) as Entry[],
  });
  const wallet = useQuery({
    queryKey: ["balances", userId],
    queryFn: async () => (await supabase.from("account_balances").select("*").eq("user_id", userId)).data ?? [],
  });
  const byAsset = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries.data ?? []) m.set(e.asset_code, (m.get(e.asset_code) ?? 0) + Number(e.credit) - Number(e.debit));
    return [...m.entries()].filter(([, v]) => v !== 0);
  }, [entries.data]);
  return { account, entries, wallet, byAsset };
}

function Retirement() {
  const { user } = Route.useRouteContext();
  const r = useRetirement(user.id);
  const acct = r.account.data;
  const locked = acct ? new Date() < new Date(acct.unlock_date) : true;
  return (
    <>
      <PageTitle title="Retirement Savings" sub="Set money aside for later. Savings stay locked until the date you choose." />
      {r.account.isLoading ? null : !acct ? <OpenAccount /> : (
        <Tabs defaultValue="overview">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="move">Add / withdraw</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="planner">Planner</TabsTrigger>
            <TabsTrigger value="fidelity">Fidelity 401(k)</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Assets saved" value={String(r.byAsset.length)} icon={<PiggyBank />} />
              <StatCard label="Unlocks on" value={fmtDate(acct.unlock_date)} icon={<CalendarClock />} />
              <StatCard label="Status" value={locked ? "Locked" : "Unlocked"} icon={locked ? <Lock /> : <Unlock />} />
            </div>
            <Panel title="Your savings" action={<StatementButton r={r} userId={user.id} email={user.email ?? ""} />}>
              {r.byAsset.length === 0 ? <Empty>Nothing saved yet. Use “Add / withdraw” to move money in from your wallet.</Empty> : (
                <div className="divide-y">
                  {r.byAsset.map(([a, v]) => (
                    <div key={a} className="flex justify-between px-6 py-3 text-sm"><span className="font-medium">{a}</span><span className="num">{fmtAmount(v)} {a}</span></div>
                  ))}
                </div>
              )}
            </Panel>
          </TabsContent>
          <TabsContent value="move" className="mt-4"><Move r={r} locked={locked} unlock={acct.unlock_date} userId={user.id} /></TabsContent>
          <TabsContent value="activity" className="mt-4">
            <Panel title="Account activity">
              {(r.entries.data ?? []).length === 0 ? <Empty>No activity yet.</Empty> : (
                <div className="divide-y">
                  {r.entries.data!.map((e) => {
                    const inn = Number(e.credit) > 0;
                    return (
                      <div key={e.id} className="flex justify-between px-6 py-3 text-sm">
                        <span>{inn ? "Added from wallet" : "Released to wallet"} · {fmtDate(e.created_at)}</span>
                        <span className="num">{inn ? "+" : "−"}{fmtAmount(inn ? e.credit : e.debit)} {e.asset_code}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </TabsContent>
          <TabsContent value="planner" className="mt-4"><Planner /></TabsContent>
          <TabsContent value="fidelity" className="mt-4"><Fidelity /></TabsContent>
        </Tabs>
      )}
      {!acct && !r.account.isLoading && <div className="mt-6"><Fidelity /></div>}
    </>
  );
}

function StatementButton({ r, userId, email }: { r: ReturnType<typeof useRetirement>; userId: string; email: string }) {
  const [busy, setBusy] = useState(false);
  async function go() {
    const acct = r.account.data;
    if (!acct) return;
    setBusy(true);
    try {
      const { data: p } = await supabase.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
      const blob = await buildRetirementStatement({ name: p?.full_name ?? "", email: p?.email ?? email, unlockDate: acct.unlock_date, openedAt: acct.created_at, entries: r.entries.data ?? [] });
      downloadBlob(blob, `ops-stock-retirement-statement-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  }
  return <Button size="sm" variant="outline" onClick={go} disabled={busy}><FileDown className="mr-2 h-4 w-4" />{busy ? "Preparing…" : "Download statement (PDF)"}</Button>;
}

function OpenAccount() {
  const qc = useQueryClient();
  const minDate = new Date(); minDate.setFullYear(minDate.getFullYear() + 1);
  const [date, setDate] = useState(() => { const d = new Date(); d.setFullYear(d.getFullYear() + 20); return d.toISOString().slice(0, 10); });
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    const { error } = await supabase.rpc("open_retirement_account", { _unlock_date: date });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Retirement Savings account opened");
    qc.invalidateQueries({ queryKey: ["retirement-account"] });
  }
  return (
    <Panel title="Open your Retirement Savings account">
      <div className="space-y-4 p-6 text-sm">
        <p className="text-muted-foreground">Move money from your wallet into savings. It stays locked until the unlock date you pick, then you can move it back. The date can’t be changed after opening.</p>
        <div className="max-w-xs space-y-1.5">
          <Label>Unlock date (at least 1 year from today)</Label>
          <Input type="date" min={minDate.toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Button onClick={open} disabled={busy}><PiggyBank className="mr-2 h-4 w-4" />{busy ? "Opening…" : "Open account"}</Button>
      </div>
    </Panel>
  );
}

function Move({ r, locked, unlock, userId }: { r: ReturnType<typeof useRetirement>; locked: boolean; unlock: string; userId: string }) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [asset, setAsset] = useState("");
  const [amount, setAmount] = useState("");
  const [idem, setIdem] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const options = mode === "in"
    ? (r.wallet.data ?? []).filter((b) => Number(b.available) > 0).map((b) => [b.asset_code!, Number(b.available)] as const)
    : r.byAsset;
  const max = options.find(([a]) => a === asset)?.[1] ?? 0;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!asset) { toast.error("Choose an asset"); return; }
    if (!(amt > 0) || amt > max) { toast.error("Enter a valid amount"); return; }
    setBusy(true);
    const fn = mode === "in" ? "retirement_contribute" : "retirement_withdraw";
    const { error } = await supabase.rpc(fn, { _asset: asset, _amount: amt, _idem: idem });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success(mode === "in" ? "Moved to Retirement Savings" : "Released to your wallet");
    setAmount(""); setIdem(crypto.randomUUID());
    qc.invalidateQueries({ queryKey: ["retirement-entries", userId] });
    qc.invalidateQueries({ queryKey: ["balances", userId] });
  }
  return (
    <Panel title="Add or withdraw">
      <form onSubmit={submit} className="max-w-md space-y-4 p-6 text-sm">
        <div className="flex gap-2">
          <Button type="button" variant={mode === "in" ? "default" : "outline"} onClick={() => { setMode("in"); setAsset(""); }}><ArrowDownToLine className="mr-2 h-4 w-4" />Add from wallet</Button>
          <Button type="button" variant={mode === "out" ? "default" : "outline"} onClick={() => { setMode("out"); setAsset(""); }}><ArrowUpFromLine className="mr-2 h-4 w-4" />Withdraw</Button>
        </div>
        {mode === "out" && locked ? (
          <p className="flex items-center gap-2 rounded-xl bg-secondary p-4"><Lock className="h-4 w-4" />Your savings are locked until {fmtDate(unlock)}.</p>
        ) : options.length === 0 ? (
          <p className="text-muted-foreground">{mode === "in" ? "Your wallet has no available balance. Make a deposit first." : "Nothing to withdraw."}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>Asset</Label>
              <select className="h-10 w-full rounded-xl border bg-card px-3" value={asset} onChange={(e) => setAsset(e.target.value)}>
                <option value="">Choose…</option>
                {options.map(([a, v]) => <option key={a} value={a}>{a} — {fmtAmount(v)} available</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Amount</Label>
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              {asset && <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setAmount(String(max))}>Use max ({fmtAmount(max)})</button>}
            </div>
            {mode === "in" && <p className="text-xs text-muted-foreground">Money added stays locked until {fmtDate(unlock)}.</p>}
            <Button type="submit" disabled={busy}>{busy ? "Working…" : mode === "in" ? "Move to savings" : "Release to wallet"}</Button>
          </>
        )}
      </form>
    </Panel>
  );
}

function Fidelity() {
  return (
    <Panel title="Connect a Fidelity 401(k)">
      <div className="flex flex-col gap-4 p-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">Want an employer-style 401(k) held by Fidelity instead? This option is paused until our agreement with Fidelity is in place. Your Ops Stock Retirement Savings is separate and not connected to Fidelity.</p>
        <Button variant="outline" onClick={() => toast.info("Fidelity connection is paused until the agreement is finalised.")}><Link2 className="mr-2 h-4 w-4" />Connect to Fidelity (paused)</Button>
      </div>
    </Panel>
  );
}

function Planner() {
  const [age, setAge] = useState(30);
  const [retireAge, setRetireAge] = useState(65);
  const [current, setCurrent] = useState("0");
  const [monthlyIn, setMonthlyIn] = useState("0");
  const [ret, setRet] = useState(5);
  const [goal, setGoal] = useState("0");
  const years = Math.max(0, retireAge - age);
  const monthly = Number(monthlyIn) || 0;
  const cur = Number(current) || 0;
  const projected = projectBalance({ current: cur, monthly, annualReturn: ret / 100, years });
  const need = requiredMonthly({ current: cur, goal: Number(goal) || 0, annualReturn: ret / 100, years });
  const curve = useMemo(() => Array.from({ length: years + 1 }, (_, y) => ({
    t: age + y, v: Math.round(projectBalance({ current: cur, monthly, annualReturn: ret / 100, years: y })),
  })), [years, age, cur, monthly, ret]);
  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <Panel title="Your assumptions">
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Current age</Label><Input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} /></div>
            <div className="space-y-1.5"><Label>Retire at</Label><Input type="number" value={retireAge} onChange={(e) => setRetireAge(Number(e.target.value))} /></div>
          </div>
          <div className="space-y-1.5"><Label>Current savings (USD)</Label><Input inputMode="decimal" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Monthly saving (USD)</Label><Input inputMode="decimal" value={monthlyIn} onChange={(e) => setMonthlyIn(e.target.value)} /></div>
          <div className="space-y-2"><Label>Expected annual return: {ret}%</Label><Slider min={0} max={12} step={0.5} value={[ret]} onValueChange={(v) => setRet(v[0] ?? 0)} /></div>
          <div className="space-y-1.5"><Label>Savings goal (USD)</Label><Input inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} /></div>
          <p className="text-xs text-muted-foreground">Estimates only; not financial advice and not a guarantee of returns.</p>
        </div>
      </Panel>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard label={`Projected at ${retireAge}`} value={fmtUsd(Math.round(projected))} />
          <StatCard label="Needed monthly for goal" value={fmtUsd(Math.round(need))} hint={projected >= (Number(goal) || 0) ? "On track" : "Below goal"} />
        </div>
        <Panel title="Projected growth">
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curve}>
                <XAxis dataKey="t" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} width={80} stroke="var(--muted-foreground)" tickFormatter={(v) => fmtUsd(v)} />
                <Tooltip formatter={(v: number) => fmtUsd(v)} labelFormatter={(l) => `Age ${l}`} />
                <Area dataKey="v" stroke="var(--chart-1)" fill="var(--accent)" fillOpacity={0.3} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
