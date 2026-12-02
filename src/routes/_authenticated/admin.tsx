import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Logo, StatusBadge } from "@/components/brand";
import { useRoles, type Role } from "@/lib/session";
import { fmtAmount, fmtDate, short, errMsg } from "@/lib/format";
import { CompanyBankAccounts, BankDepositQueue } from "@/components/admin-bank";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Administration — Ops Stock" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

function useRpc() {
  const qc = useQueryClient();
  return async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.rpc(fn as never, args as never);
    if (error) { toast.error(errMsg(error)); return false; }
    toast.success(ok);
    qc.invalidateQueries();
    return true;
  };
}

function Admin() {
  const { user } = Route.useRouteContext();
  const { isStaff, isFinance, isSuper, loading, roles } = useRoles(user.id);
  if (loading) return <div className="p-10 text-sm text-muted-foreground">Loading…</div>;
  if (!isStaff) return <div className="p-10"><p>You don't have access to administration.</p><Link to="/app" className="text-accent-ink">Back to dashboard</Link></div>;
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-navy">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3"><Logo onNavy /><span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">Operations</span></div>
          <div className="flex items-center gap-4 text-xs text-navy-muted">
            <span className="hidden sm:inline">{roles.filter((r) => r !== "customer").join(", ")}</span>
            <Link to="/app" className="rounded-full border border-navy-border px-3 py-1.5 text-navy-foreground hover:bg-navy-border">Customer view</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 md:px-6"><h1 className="mb-6 text-[28px] font-semibold md:text-[34px]">Financial operations</h1>
        <Tabs defaultValue="overview">
          <div className="overflow-x-auto pb-2">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="deposits">Deposits</TabsTrigger>
              <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
              <TabsTrigger value="kyc">KYC</TabsTrigger>
              <TabsTrigger value="investments">Investments</TabsTrigger>
              <TabsTrigger value="customers">Customers</TabsTrigger>
              <TabsTrigger value="ledger">Ledger</TabsTrigger>
              <TabsTrigger value="support">Support</TabsTrigger>
              <TabsTrigger value="audit">Audit</TabsTrigger>
              <TabsTrigger value="config">Configuration</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="overview"><Overview /></TabsContent>
          <TabsContent value="deposits"><div className="space-y-4"><Deposits canAct={isFinance} /><BankDepositQueue canAct={isFinance} /></div></TabsContent>
          <TabsContent value="withdrawals"><Withdrawals canAct={isFinance} me={user.id} /></TabsContent>
          <TabsContent value="kyc"><Kyc /></TabsContent>
          <TabsContent value="investments"><Investments canAct={isFinance} /></TabsContent>
          <TabsContent value="customers"><Customers isSuper={isSuper} /></TabsContent>
          <TabsContent value="ledger"><Ledger /></TabsContent>
          <TabsContent value="support"><Support /></TabsContent>
          <TabsContent value="audit"><Audit /></TabsContent>
          <TabsContent value="config"><Config isSuper={isSuper} isFinance={isFinance} /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function Overview() {
  const q = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const c = async (t: "deposits" | "withdrawals" | "investment_requests", s: "pending" | "approved") =>
        (await supabase.from(t).select("id", { count: "exact", head: true }).eq("status", s)).count ?? 0;
      const kyc = (await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("kyc_status", "pending")).count ?? 0;
      const users = (await supabase.from("profiles").select("id", { count: "exact", head: true })).count ?? 0;
      const entries = (await supabase.from("ledger_entries").select("account, asset_code, debit, credit")).data ?? [];
      const liab: Record<string, number> = {};
      entries.filter((e) => e.account !== "platform_custody").forEach((e) => { liab[e.asset_code] = (liab[e.asset_code] ?? 0) + Number(e.credit) - Number(e.debit); });
      return { dep: await c("deposits", "pending"), wd: await c("withdrawals", "pending"), wdA: await c("withdrawals", "approved"), inv: await c("investment_requests", "pending"), kyc, users, liab };
    },
  });
  const d = q.data;
  const cards = [["Pending deposits", d?.dep], ["Pending withdrawals", d?.wd], ["Awaiting transfer", d?.wdA], ["Pending KYC", d?.kyc], ["Investment requests", d?.inv], ["Customers", d?.users]];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {cards.map(([l, v]) => (
          <div key={l as string} className="card-surface p-5 transition-transform hover:-translate-y-0.5"><p className="text-xs text-muted-foreground">{l}</p><p className="num mt-3 text-3xl font-medium">{v ?? "—"}</p></div>
        ))}
      </div>
      <Panel title="Customer liabilities by asset (from ledger)">
        {!d || !Object.keys(d.liab).length ? <Empty>No ledger postings yet.</Empty> : Object.entries(d.liab).map(([a, v]) => (
          <div key={a} className="flex justify-between border-b px-5 py-3 text-sm last:border-0"><span>{a}</span><span className="num">{fmtAmount(v)}</span></div>
        ))}
      </Panel>
    </div>
  );
}

function Deposits({ canAct }: { canAct: boolean }) {
  const rpc = useRpc();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const q = useQuery({
    queryKey: ["admin-deposits", status],
    queryFn: async () => (await supabase.from("deposits").select("*, deposit_addresses(address)").eq("status", status).order("created_at")).data ?? [],
  });
  const [form, setForm] = useState<Record<string, { amt: string; conf: string; note: string }>>({});
  return (
    <Panel title="Deposit verification queue" action={<StatusFilter value={status} onChange={setStatus} opts={["pending", "approved", "rejected"]} />}>
      {!q.data?.length ? <Empty>Nothing here.</Empty> : q.data.map((d) => {
        const f = form[d.id] ?? { amt: String(d.amount), conf: "", note: "" };
        const set = (p: Partial<typeof f>) => setForm({ ...form, [d.id]: { ...f, ...p } });
        return (
          <div key={d.id} className="space-y-2 border-b p-5 text-sm last:border-0">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="num">{fmtAmount(d.amount)} {d.asset_code} · {d.network}</p><StatusBadge status={d.status} />
            </div>
            <p className="num break-all text-xs text-muted-foreground">Tx: {d.tx_hash}</p>
            <p className="num break-all text-xs text-muted-foreground">To: {(d.deposit_addresses as { address: string } | null)?.address} · user {short(d.user_id, 4)} · {fmtDate(d.created_at)}</p>
            {d.status !== "pending" && <p className="text-xs">Verified {fmtAmount(d.verified_amount)} · {d.confirmations ?? "—"} conf · {d.review_note}</p>}
            {canAct && d.status === "pending" && (
              <div className="grid gap-2 pt-2 sm:grid-cols-[1fr_1fr_2fr_auto_auto]">
                <Input placeholder="Verified on-chain amount" value={f.amt} onChange={(e) => set({ amt: e.target.value })} />
                <Input placeholder="Confirmations" value={f.conf} onChange={(e) => set({ conf: e.target.value })} />
                <Input placeholder="Note" value={f.note} onChange={(e) => set({ note: e.target.value })} />
                <Button size="sm" variant="accent" onClick={() => rpc("review_deposit", { _id: d.id, _approve: true, _verified_amount: Number(f.amt), _confirmations: Number(f.conf), _note: f.note || null }, "Deposit approved and credited")}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => rpc("review_deposit", { _id: d.id, _approve: false, _verified_amount: null, _confirmations: null, _note: f.note || "Could not verify transaction" }, "Deposit rejected")}>Reject</Button>
              </div>
            )}
          </div>
        );
      })}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">Verify the hash on a block explorer: receiving address, network, amount and confirmations — independently of anything the customer provides.</p>
    </Panel>
  );
}

function Withdrawals({ canAct, me }: { canAct: boolean; me: string }) {
  const rpc = useRpc();
  const [status, setStatus] = useState<"pending" | "approved" | "completed" | "rejected">("pending");
  const q = useQuery({
    queryKey: ["admin-wd", status],
    queryFn: async () => (await supabase.from("withdrawals").select("*").eq("status", status).order("created_at")).data ?? [],
  });
  const [note, setNote] = useState<Record<string, string>>({});
  const [hash, setHash] = useState<Record<string, string>>({});
  return (
    <Panel title="Withdrawal approval queue" action={<StatusFilter value={status} onChange={setStatus} opts={["pending", "approved", "completed", "rejected"]} />}>
      {!q.data?.length ? <Empty>Nothing here.</Empty> : q.data.map((w) => (
        <div key={w.id} className="space-y-2 border-b p-5 text-sm last:border-0">
          <div className="flex flex-wrap justify-between gap-2">
            <p className="num">{fmtAmount(w.amount)} {w.asset_code} · {w.network}</p>
            <div className="flex gap-2">{w.requires_dual_approval && <span className="rounded bg-warning/15 px-2 py-0.5 text-[11px] text-warning">DUAL · {w.second_approver ? 2 : w.first_approver ? 1 : 0}/2</span>}<StatusBadge status={w.status} /></div>
          </div>
          <p className="num break-all text-xs text-muted-foreground">{w.bank_account_id ? "Bank payout" : "Destination"}: {w.destination_address}</p>
          <p className="text-xs text-muted-foreground">user {short(w.user_id, 4)} · {fmtDate(w.created_at)}{w.tx_hash && ` · tx ${w.tx_hash}`}</p>
          {canAct && (w.status === "pending" || w.status === "approved") && (
            <div className="flex flex-wrap gap-2 pt-2">
              <Input className="max-w-xs" placeholder="Note" value={note[w.id] ?? ""} onChange={(e) => setNote({ ...note, [w.id]: e.target.value })} />
              {w.status === "pending" && w.first_approver !== me && (
                <Button size="sm" variant="accent" onClick={() => rpc("review_withdrawal", { _id: w.id, _action: "approve", _note: note[w.id] || null, _tx_hash: null }, "Approval recorded")}>
                  {w.requires_dual_approval && w.first_approver ? "Second approval" : "Approve"}
                </Button>
              )}
              {w.status === "approved" && (
                <>
                  <Input className="num max-w-sm" placeholder={w.bank_account_id ? "Bank transfer reference" : "On-chain tx hash from custody"} value={hash[w.id] ?? ""} onChange={(e) => setHash({ ...hash, [w.id]: e.target.value })} />
                  <Button size="sm" onClick={() => rpc("review_withdrawal", { _id: w.id, _action: "complete", _note: null, _tx_hash: hash[w.id] ?? "" }, "Withdrawal settled")}>Mark sent</Button>
                </>
              )}
              <Button size="sm" variant="outline" onClick={() => rpc("review_withdrawal", { _id: w.id, _action: "reject", _note: note[w.id] || null, _tx_hash: null }, "Rejected — funds released")}>Reject</Button>
            </div>
          )}
        </div>
      ))}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">Execute the transfer in your approved custody platform first, then record its transaction hash here.</p>
    </Panel>
  );
}

function Kyc() {
  const rpc = useRpc();
  const q = useQuery({ queryKey: ["admin-kyc"], queryFn: async () => (await supabase.from("profiles").select("*").eq("kyc_status", "pending").order("kyc_submitted_at")).data ?? [] });
  const [note, setNote] = useState<Record<string, string>>({});
  return (
    <Panel title="Identity verification queue">
      {!q.data?.length ? <Empty>No pending verifications.</Empty> : q.data.map((p) => (
        <div key={p.id} className="space-y-1 border-b p-5 text-sm last:border-0">
          <p className="font-medium">{p.full_name} <span className="text-xs text-muted-foreground">{p.email}</span></p>
          <p className="text-xs text-muted-foreground">{p.country} · DOB {p.date_of_birth} · {p.id_document_type} {p.id_document_number}</p>
          <p className="text-xs text-muted-foreground">{p.address}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Input className="max-w-xs" placeholder="Note" value={note[p.id] ?? ""} onChange={(e) => setNote({ ...note, [p.id]: e.target.value })} />
            <Button size="sm" variant="accent" onClick={() => rpc("review_kyc", { _user: p.id, _approve: true, _note: note[p.id] || null }, "Approved")}>Approve</Button>
            <Button size="sm" variant="outline" onClick={() => rpc("review_kyc", { _user: p.id, _approve: false, _note: note[p.id] || "Details could not be verified" }, "Rejected")}>Reject</Button>
          </div>
        </div>
      ))}
    </Panel>
  );
}

function Investments({ canAct }: { canAct: boolean }) {
  const rpc = useRpc();
  const q = useQuery({ queryKey: ["admin-inv"], queryFn: async () => (await supabase.from("investment_requests").select("*").in("status", ["pending", "approved"]).order("created_at")).data ?? [] });
  const [ref, setRef] = useState<Record<string, string>>({});
  return (
    <Panel title="Investment requests">
      {!q.data?.length ? <Empty>No open requests.</Empty> : q.data.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-2 border-b p-5 text-sm last:border-0">
          <div className="flex-1"><p className="capitalize">{r.side} {r.asset_code} · <span className="num">${fmtAmount(r.amount_usd, 2)}</span></p><p className="text-xs text-muted-foreground">user {short(r.user_id, 4)} · {fmtDate(r.created_at)}</p></div>
          <StatusBadge status={r.status} />
          {canAct && (
            <>
              {r.status === "pending" && <Button size="sm" variant="outline" onClick={() => rpc("review_investment_request", { _id: r.id, _status: "approved", _provider_ref: null, _note: "Routed to provider" }, "Marked as routed")}>Route</Button>}
              <Input className="max-w-[200px]" placeholder="Provider execution ref" value={ref[r.id] ?? ""} onChange={(e) => setRef({ ...ref, [r.id]: e.target.value })} />
              <Button size="sm" variant="accent" onClick={() => rpc("review_investment_request", { _id: r.id, _status: "completed", _provider_ref: ref[r.id] ?? "", _note: null }, "Execution recorded")}>Confirm executed</Button>
              <Button size="sm" variant="ghost" onClick={() => rpc("review_investment_request", { _id: r.id, _status: "rejected", _provider_ref: null, _note: "Rejected" }, "Rejected")}>Reject</Button>
            </>
          )}
        </div>
      ))}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">No execution provider is connected yet. Only confirm execution with a real reference from an authorized broker or exchange.</p>
    </Panel>
  );
}

const ROLES: Role[] = ["support", "finance_admin", "super_admin"];
function Customers({ isSuper }: { isSuper: boolean }) {
  const rpc = useRpc();
  const [s, setS] = useState("");
  const q = useQuery({
    queryKey: ["admin-users", s],
    queryFn: async () => {
      let qq = supabase.from("profiles").select("id, email, full_name, kyc_status, created_at").order("created_at", { ascending: false }).limit(100);
      if (s.trim()) qq = qq.ilike("email", `%${s.trim().replace(/[%_]/g, "")}%`);
      const users = (await qq).data ?? [];
      const roles = (await supabase.from("user_roles").select("user_id, role")).data ?? [];
      return users.map((u) => ({ ...u, roles: roles.filter((r) => r.user_id === u.id).map((r) => r.role as Role) }));
    },
  });
  return (
    <Panel title="Customers & staff permissions" action={<Input className="h-8 w-48" placeholder="Search email" value={s} onChange={(e) => setS(e.target.value)} />}>
      {!q.data?.length ? <Empty>No users.</Empty> : q.data.map((u) => (
        <div key={u.id} className="flex flex-wrap items-center gap-2 border-b px-5 py-3 text-sm last:border-0">
          <div className="min-w-0 flex-1"><p className="truncate">{u.full_name ?? "—"} <span className="text-xs text-muted-foreground">{u.email}</span></p></div>
          <StatusBadge status={u.kyc_status} />
          {ROLES.map((r) => {
            const has = u.roles.includes(r);
            return (
              <Button key={r} size="sm" variant={has ? "default" : "outline"} disabled={!isSuper}
                onClick={() => rpc("set_user_role", { _user: u.id, _role: r, _grant: !has }, has ? "Role revoked" : "Role granted")}>
                {r.replace("_", " ")}
              </Button>
            );
          })}
        </div>
      ))}
    </Panel>
  );
}

function Ledger() {
  const q = useQuery({
    queryKey: ["admin-ledger"],
    queryFn: async () => (await supabase.from("ledger_entries").select("*, ledger_transactions(kind, idempotency_key)").order("id", { ascending: false }).limit(200)).data ?? [],
  });
  return (
    <Panel title="Transaction ledger (latest 200 entries)">
      {!q.data?.length ? <Empty>No entries.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground"><tr><th className="px-4 py-2">#</th><th>Kind</th><th>Account</th><th>User</th><th>Asset</th><th className="text-right">Debit</th><th className="px-4 text-right">Credit</th><th>Time</th></tr></thead>
            <tbody className="num">
              {q.data.map((e) => (
                <tr key={e.id} className="border-t">
                  <td className="px-4 py-2">{e.id}</td><td>{(e.ledger_transactions as { kind: string } | null)?.kind}</td><td>{e.account}</td><td>{short(e.user_id, 4)}</td><td>{e.asset_code}</td>
                  <td className="text-right">{Number(e.debit) ? fmtAmount(e.debit) : ""}</td><td className="px-4 text-right">{Number(e.credit) ? fmtAmount(e.credit) : ""}</td><td className="whitespace-nowrap pr-4">{fmtDate(e.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function Support() {
  const rpc = useRpc();
  const q = useQuery({ queryKey: ["admin-tickets"], queryFn: async () => (await supabase.from("support_tickets").select("*").neq("status", "closed").order("created_at")).data ?? [] });
  const [reply, setReply] = useState<Record<string, string>>({});
  return (
    <Panel title="Open support tickets">
      {!q.data?.length ? <Empty>No open tickets.</Empty> : q.data.map((t) => (
        <div key={t.id} className="space-y-2 border-b p-5 text-sm last:border-0">
          <div className="flex justify-between"><p className="font-medium">{t.subject}</p><StatusBadge status={t.status} /></div>
          <p className="text-muted-foreground">{t.message}</p>
          <div className="flex flex-wrap gap-2">
            <Input className="flex-1" placeholder="Reply" value={reply[t.id] ?? t.staff_reply ?? ""} onChange={(e) => setReply({ ...reply, [t.id]: e.target.value })} />
            <Button size="sm" onClick={() => rpc("reply_ticket", { _id: t.id, _reply: reply[t.id] ?? "", _close: false }, "Replied")}>Reply</Button>
            <Button size="sm" variant="outline" onClick={() => rpc("reply_ticket", { _id: t.id, _reply: reply[t.id] ?? t.staff_reply ?? "Closed", _close: true }, "Closed")}>Close</Button>
          </div>
        </div>
      ))}
    </Panel>
  );
}

function Audit() {
  const q = useQuery({ queryKey: ["admin-audit"], queryFn: async () => (await supabase.from("audit_logs").select("*").order("id", { ascending: false }).limit(200)).data ?? [] });
  return (
    <Panel title="Audit log">
      {!q.data?.length ? <Empty>No events.</Empty> : q.data.map((a) => (
        <div key={a.id} className="flex flex-wrap justify-between gap-2 border-b px-5 py-2.5 text-xs last:border-0">
          <span className="num font-medium">{a.action}</span>
          <span className="num text-muted-foreground">{a.entity} {short(a.entity_id, 4)} · by {short(a.actor_id, 4)}</span>
          <span className="num w-full break-all text-muted-foreground sm:w-auto">{JSON.stringify(a.details)}</span>
          <span className="text-muted-foreground">{fmtDate(a.created_at)}</span>
        </div>
      ))}
    </Panel>
  );
}

function Config({ isSuper, isFinance }: { isSuper: boolean; isFinance: boolean }) {
  const rpc = useRpc();
  const cfg = useQuery({ queryKey: ["config"], queryFn: async () => (await supabase.from("platform_config").select("*")).data ?? [] });
  const assets = useQuery({ queryKey: ["assets-all"], queryFn: async () => (await supabase.from("assets").select("*").order("asset_class").order("code")).data ?? [] });
  const addrs = useQuery({ queryKey: ["admin-addrs"], queryFn: async () => (await supabase.from("deposit_addresses").select("*").order("asset_code")).data ?? [] });
  const [vals, setVals] = useState<Record<string, string>>({});
  const [na, setNa] = useState({ asset: "BTC", network: "", address: "", memo: "" });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Platform settings">
        {cfg.data?.map((c) => (
          <div key={c.key} className="flex items-center gap-2 border-b px-5 py-3 text-sm last:border-0">
            <span className="flex-1">{c.key.replace(/_/g, " ")}</span>
            <Input className="w-32" disabled={!isSuper} value={vals[c.key] ?? String(c.value)} onChange={(e) => setVals({ ...vals, [c.key]: e.target.value })} />
            {isSuper && <Button size="sm" onClick={() => rpc("set_config_value", { _key: c.key, _value: Number(vals[c.key] ?? c.value) }, "Saved")}>Save</Button>}
          </div>
        ))}
      </Panel>
      <Panel title="Assets">
        {assets.data?.map((a) => (
          <div key={a.code} className="flex items-center gap-2 border-b px-5 py-2.5 text-sm last:border-0">
            <span className="w-16 font-medium">{a.code}</span><span className="flex-1 text-xs text-muted-foreground">{a.asset_class}</span>
            <Button size="sm" variant={a.is_active ? "default" : "outline"} disabled={!isSuper} onClick={() => rpc("set_asset_flags", { _code: a.code, _active: !a.is_active, _deposits: a.deposits_enabled }, "Updated")}>Active</Button>
            {a.asset_class === "crypto" && <Button size="sm" variant={a.deposits_enabled ? "default" : "outline"} disabled={!isSuper} onClick={() => rpc("set_asset_flags", { _code: a.code, _active: a.is_active, _deposits: !a.deposits_enabled }, "Updated")}>Deposits</Button>}
          </div>
        ))}
      </Panel>
      <div className="lg:col-span-2"><CompanyBankAccounts canEdit={isFinance} /></div>
      <div className="lg:col-span-2">
        <Panel title="Company deposit addresses">
          {addrs.data?.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-2 border-b px-5 py-2.5 text-sm last:border-0">
              <span className="w-14 font-medium">{a.asset_code}</span><span className="w-24 text-xs">{a.network}</span>
              <span className="num min-w-0 flex-1 break-all text-xs">{a.address}</span>
              {isFinance && <Button size="sm" variant={a.is_active ? "default" : "outline"} onClick={() => rpc("upsert_deposit_address", { _asset: a.asset_code, _network: a.network, _address: a.address, _memo: a.memo ?? "", _active: !a.is_active }, "Updated")}>{a.is_active ? "Active" : "Inactive"}</Button>}
            </div>
          ))}
          {isFinance && (
            <div className="grid gap-2 p-5 sm:grid-cols-[100px_1fr_2fr_1fr_auto]">
              <select className="h-9 rounded-md border bg-background px-2 text-sm" value={na.asset} onChange={(e) => setNa({ ...na, asset: e.target.value })}>
                {assets.data?.filter((a) => a.asset_class === "crypto").map((a) => <option key={a.code}>{a.code}</option>)}
              </select>
              <Input placeholder="Network" value={na.network} onChange={(e) => setNa({ ...na, network: e.target.value })} />
              <Input placeholder="Address" className="num" value={na.address} onChange={(e) => setNa({ ...na, address: e.target.value })} />
              <Input placeholder="Memo (optional)" value={na.memo} onChange={(e) => setNa({ ...na, memo: e.target.value })} />
              <Button onClick={async () => { if (await rpc("upsert_deposit_address", { _asset: na.asset, _network: na.network, _address: na.address, _memo: na.memo, _active: true }, "Address added")) setNa({ ...na, network: "", address: "", memo: "" }); }}>Add</Button>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function StatusFilter<T extends string>({ value, onChange, opts }: { value: T; onChange: (v: T) => void; opts: T[] }) {
  return (
    <select className="h-8 rounded-md border bg-background px-2 text-xs" value={value} onChange={(e) => onChange(e.target.value as T)}>
      {opts.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}
