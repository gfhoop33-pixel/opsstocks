import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, PiggyBank, Building2, TrendingUp, Wallet, Lock, FileText, Users } from "lucide-react";
import { PageTitle, Panel, StatCard } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtUsd } from "@/lib/format";
import { projectBalance, requiredMonthly, employerMatch } from "@/lib/retirement";

export const Route = createFileRoute("/_authenticated/app/retirement")({
  head: () => ({ meta: [{ title: "401(k) Retirement (Demo) — Ops Stock" }, { name: "robots", content: "noindex" }] }),
  component: Retirement,
});

// ILLUSTRATIVE SAMPLE DATA — not a real account, not linked to the ledger.
const DEMO = { employee: 18400, employer: 7360, growth: 6240, vestedPct: 0.6 };
const balance = DEMO.employee + DEMO.employer + DEMO.growth;
const vested = DEMO.employee + DEMO.growth + DEMO.employer * DEMO.vestedPct;
const allocation = [
  { name: "US Total Market ETF", type: "ETF", pct: 40, risk: "Medium" },
  { name: "International Index Fund", type: "Mutual fund", pct: 20, risk: "Medium" },
  { name: "Target Date 2055 Fund", type: "Mutual fund", pct: 20, risk: "Medium" },
  { name: "US Aggregate Bond ETF", type: "ETF", pct: 15, risk: "Low" },
  { name: "Stable Value Fund", type: "Stable value", pct: 5, risk: "Low" },
];
const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const history = Array.from({ length: 24 }, (_, i) => ({
  t: new Date(2025, i, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
  v: Math.round(8000 + i * 1000 + Math.sin(i / 2) * 900),
}));
const contribs = Array.from({ length: 6 }, (_, i) => ({
  date: new Date(2026, 9 - i, 15).toLocaleDateString("en-US", { dateStyle: "medium" }),
  employee: 766.67, employer: 306.67,
}));

function DemoNotice() {
  return (
    <div className="mb-6 flex gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <p><strong>Demo preview — not a real retirement account.</strong> All figures below are illustrative sample data. Your 401(k) is held and administered by Fidelity Workplace, not by Ops Stock — we never take custody of retirement funds or move them. This section is a planning and reporting view, kept separate from your brokerage account and your balances. Account opening, contributions, investments and distributions stay disabled until the Fidelity Workplace arrangement is live.</p>
    </div>
  );
}

function disabled() { toast.info("Not available yet — 401(k) services run through Fidelity Workplace and open once that arrangement is live."); }

function Retirement() {
  return (
    <>
      <PageTitle title="401(k) Retirement" sub="Plan for retirement in a space kept separate from your brokerage investments."
        action={<Button onClick={disabled} variant="outline"><Lock className="mr-2 h-4 w-4" />Open account (coming soon)</Button>} />
      <DemoNotice />
      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap h-auto">
          {["overview", "account", "portfolio", "planner", "manage"].map((t) => <TabsTrigger key={t} value={t} className="capitalize">{t}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="overview" className="mt-4 space-y-4"><Overview /></TabsContent>
        <TabsContent value="account" className="mt-4 space-y-4"><Account /></TabsContent>
        <TabsContent value="portfolio" className="mt-4 space-y-4"><Portfolio /></TabsContent>
        <TabsContent value="planner" className="mt-4"><Planner /></TabsContent>
        <TabsContent value="manage" className="mt-4"><Manage /></TabsContent>
      </Tabs>
    </>
  );
}

function Overview() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total retirement savings" value={fmtUsd(balance)} hint="Sample" icon={<PiggyBank />} />
        <StatCard label="Your contributions" value={fmtUsd(DEMO.employee)} icon={<Wallet />} />
        <StatCard label="Employer match" value={fmtUsd(DEMO.employer)} icon={<Building2 />} />
        <StatCard label="Investment growth" value={fmtUsd(DEMO.growth)} hint={`+${((DEMO.growth / (balance - DEMO.growth)) * 100).toFixed(1)}% sample`} icon={<TrendingUp />} />
      </div>
      <Panel title="Balance history (sample)">
        <div className="h-72 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history}>
              <XAxis dataKey="t" tick={{ fontSize: 11 }} interval={3} stroke="var(--muted-foreground)" />
              <YAxis tick={{ fontSize: 11 }} width={70} stroke="var(--muted-foreground)" tickFormatter={(v) => fmtUsd(v)} />
              <Tooltip formatter={(v: number) => fmtUsd(v)} />
              <Area dataKey="v" stroke="var(--chart-1)" fill="var(--accent)" fillOpacity={0.3} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </>
  );
}

function Account() {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Account balance" value={fmtUsd(balance)} hint="Sample" />
        <StatCard label="Vested balance" value={fmtUsd(vested)} hint={`Employer match ${DEMO.vestedPct * 100}% vested`} />
        <StatCard label="Unvested balance" value={fmtUsd(balance - vested)} hint="Vests over 5-year schedule" />
      </div>
      <Panel title="Custodian & plan administration">
        <div className="grid gap-3 p-6 sm:grid-cols-3">
          {[
            { k: "Retirement assets held by", v: "Fidelity Workplace", s: "Arrangement in progress — not yet live" },
            { k: "Contributions & distributions", v: "Processed by Fidelity", s: "Ops Stock never moves retirement funds" },
            { k: "Ops Stock role", v: "Planning & reporting", s: "Interface only" },
          ].map((r) => (
            <div key={r.k} className="rounded-xl bg-secondary p-4">
              <p className="text-xs text-muted-foreground">{r.k}</p>
              <p className="mt-1 font-medium">{r.v}</p>
              <p className="text-xs text-muted-foreground">{r.s}</p>
            </div>
          ))}
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Contribution history (sample)">
          <div className="divide-y">
            {contribs.map((c) => (
              <div key={c.date} className="flex justify-between px-6 py-3 text-sm">
                <span>{c.date}</span>
                <span className="num text-right">You {fmtUsd(c.employee)} · Employer {fmtUsd(c.employer)}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Statements">
          <div className="divide-y">
            {["Q3 2026", "Q2 2026", "Q1 2026", "Annual 2025"].map((s) => (
              <button key={s} onClick={disabled} className="flex w-full items-center justify-between px-6 py-3 text-sm hover:bg-secondary">
                <span className="flex items-center gap-2"><FileText className="h-4 w-4" />{s} statement</span>
                <span className="text-xs text-muted-foreground">Sample · unavailable</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

function Portfolio() {
  const low = allocation.filter((a) => a.risk === "Low").reduce((s, a) => s + a.pct, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <Panel title="Allocation (sample)">
        <div className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={allocation} dataKey="pct" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
                {allocation.map((_, i) => <Cell key={i} fill={colors[i]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => `${v}%`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-3 px-6 pb-6 text-sm">
          <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Risk level</p><p className="font-medium">Moderate</p></div>
          <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Diversification</p><p className="font-medium">{allocation.length} funds · {low}% defensive</p></div>
        </div>
      </Panel>
      <Panel title="Eligible investment options">
        <div className="divide-y">
          {allocation.map((a, i) => (
            <div key={a.name} className="flex items-center justify-between gap-3 px-6 py-3 text-sm">
              <span className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ background: colors[i] }} /><span><p className="font-medium">{a.name}</p><p className="text-xs text-muted-foreground">{a.type} · {a.risk} risk</p></span></span>
              <span className="num">{a.pct}%</span>
            </div>
          ))}
        </div>
        <div className="p-6 pt-2"><Button variant="outline" onClick={disabled}><Lock className="mr-2 h-4 w-4" />Change allocation</Button></div>
      </Panel>
    </div>
  );
}

function Planner() {
  const [age, setAge] = useState(32);
  const [retireAge, setRetireAge] = useState(65);
  const [current, setCurrent] = useState(String(balance));
  const [salary, setSalary] = useState("85000");
  const [pct, setPct] = useState(8);
  const [ret, setRet] = useState(6);
  const [goal, setGoal] = useState("1500000");
  const years = Math.max(0, retireAge - age);
  const sal = Number(salary) || 0;
  const match = employerMatch(sal, pct / 100, 0.5, 0.06);
  const monthly = (sal * (pct / 100) + match) / 12;
  const projected = projectBalance({ current: Number(current) || 0, monthly, annualReturn: ret / 100, years });
  const need = requiredMonthly({ current: Number(current) || 0, goal: Number(goal) || 0, annualReturn: ret / 100, years });
  const curve = useMemo(() => Array.from({ length: years + 1 }, (_, y) => ({
    t: age + y, v: Math.round(projectBalance({ current: Number(current) || 0, monthly, annualReturn: ret / 100, years: y })),
  })), [years, age, current, monthly, ret]);
  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <Panel title="Your assumptions">
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Current age</Label><Input type="number" value={age} onChange={(e) => setAge(Number(e.target.value))} /></div>
            <div className="space-y-1.5"><Label>Retire at</Label><Input type="number" value={retireAge} onChange={(e) => setRetireAge(Number(e.target.value))} /></div>
          </div>
          <div className="space-y-1.5"><Label>Current savings</Label><Input inputMode="decimal" value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Annual salary</Label><Input inputMode="decimal" value={salary} onChange={(e) => setSalary(e.target.value)} /></div>
          <div className="space-y-2"><Label>Your contribution: {pct}% of salary</Label><Slider min={0} max={30} step={1} value={[pct]} onValueChange={(v) => setPct(v[0] ?? 0)} /></div>
          <div className="space-y-2"><Label>Expected annual return: {ret}%</Label><Slider min={0} max={12} step={0.5} value={[ret]} onValueChange={(v) => setRet(v[0] ?? 0)} /></div>
          <div className="space-y-1.5"><Label>Savings goal</Label><Input inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} /></div>
          <p className="text-xs text-muted-foreground">Assumes a 50% employer match up to 6% of salary. Estimates only; not financial advice and not a guarantee of returns.</p>
        </div>
      </Panel>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label={`Projected at ${retireAge}`} value={fmtUsd(Math.round(projected))} />
          <StatCard label="Monthly contribution (incl. match)" value={fmtUsd(Math.round(monthly))} hint={`Match ${fmtUsd(Math.round(match / 12))}/mo`} />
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

function Manage() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Beneficiaries (sample)">
        <div className="divide-y">
          {[{ n: "Primary beneficiary", s: "Spouse · 100%" }, { n: "Contingent beneficiary", s: "Not set" }].map((b) => (
            <div key={b.n} className="flex items-center gap-3 px-6 py-3 text-sm"><Users className="h-4 w-4" /><div><p className="font-medium">{b.n}</p><p className="text-xs text-muted-foreground">{b.s}</p></div></div>
          ))}
        </div>
        <div className="p-6 pt-2"><Button variant="outline" onClick={disabled}><Lock className="mr-2 h-4 w-4" />Edit beneficiaries</Button></div>
      </Panel>
      <Panel title="Withdrawals & distributions">
        <div className="space-y-3 p-6 text-sm text-muted-foreground">
          <p>Hardship withdrawals, loans, rollovers and retirement distributions are processed by Fidelity Workplace and may carry taxes and early-withdrawal penalties.</p>
          <Button onClick={disabled}><Lock className="mr-2 h-4 w-4" />Request distribution</Button>
        </div>
      </Panel>
      <Panel title="Account activity (sample)" className="lg:col-span-2">
        <div className="divide-y">
          {contribs.slice(0, 4).map((c) => (
            <div key={c.date} className="flex justify-between px-6 py-3 text-sm"><span>Payroll contribution · {c.date}</span><span className="num">{fmtUsd(c.employee + c.employer)}</span></div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
