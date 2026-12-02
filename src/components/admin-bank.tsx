import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/brand";
import { fmtAmount, fmtDate, short, errMsg } from "@/lib/format";

function useRpc() {
  const qc = useQueryClient();
  return async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.rpc(fn as never, args as never);
    if (error) { toast.error(errMsg(error)); return false; }
    toast.success(ok); qc.invalidateQueries(); return true;
  };
}

const empty = { currency: "USD", bank: "", name: "", number: "", routing: "", swift: "", instructions: "" };

export function CompanyBankAccounts({ canEdit }: { canEdit: boolean }) {
  const rpc = useRpc();
  const q = useQuery({ queryKey: ["admin-company-banks"], queryFn: async () => (await supabase.from("company_bank_accounts").select("*").order("created_at")).data ?? [] });
  const [f, setF] = useState(empty);
  const save = async () => {
    if (await rpc("upsert_company_bank_account", { _id: null, _currency: f.currency, _bank: f.bank, _name: f.name, _number: f.number, _routing: f.routing, _swift: f.swift, _instructions: f.instructions, _active: true }, "Bank account added")) setF(empty);
  };
  return (
    <Panel title="Company bank accounts (for customer transfers)">
      {!q.data?.length && <Empty>No bank account added yet. Customers can't pay by bank transfer until you add one.</Empty>}
      {q.data?.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center gap-2 border-b px-5 py-3 text-sm last:border-0">
          <div className="min-w-0 flex-1"><p className="font-medium">{b.bank_name} · {b.currency}</p><p className="num text-xs text-muted-foreground">{b.account_name} · {b.account_number}{b.routing_code && ` · ${b.routing_code}`}{b.swift_code && ` · ${b.swift_code}`}</p></div>
          {canEdit && <Button size="sm" variant={b.is_active ? "default" : "outline"} onClick={() => rpc("upsert_company_bank_account", { _id: b.id, _currency: b.currency, _bank: b.bank_name, _name: b.account_name, _number: b.account_number, _routing: b.routing_code ?? "", _swift: b.swift_code ?? "", _instructions: b.instructions ?? "", _active: !b.is_active }, "Updated")}>{b.is_active ? "Active" : "Inactive"}</Button>}
        </div>
      ))}
      {canEdit && (
        <div className="grid gap-2 border-t p-5 sm:grid-cols-3">
          <Input placeholder="Bank name" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })} />
          <Input placeholder="Account name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Input placeholder="Account number / IBAN" className="num" value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} />
          <Input placeholder="Routing / sort code" value={f.routing} onChange={(e) => setF({ ...f, routing: e.target.value })} />
          <Input placeholder="SWIFT / BIC" value={f.swift} onChange={(e) => setF({ ...f, swift: e.target.value })} />
          <Input placeholder="Currency" value={f.currency} disabled />
          <Input className="sm:col-span-2" placeholder="Instructions for customers (optional)" value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} />
          <Button onClick={save}>Add bank account</Button>
        </div>
      )}
    </Panel>
  );
}

function Proof({ path }: { path: string }) {
  const q = useQuery({ queryKey: ["proof", path], queryFn: async () => (await supabase.storage.from("transfer-proofs").createSignedUrl(path, 600)).data?.signedUrl ?? null, staleTime: 500_000 });
  if (!q.data) return <span className="text-xs text-muted-foreground">Loading receipt…</span>;
  return <a href={q.data} target="_blank" rel="noreferrer"><img src={q.data} alt="Transfer receipt" className="h-28 w-28 rounded-lg border object-cover" /></a>;
}

export function BankDepositQueue({ canAct }: { canAct: boolean }) {
  const rpc = useRpc();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const q = useQuery({ queryKey: ["admin-bank-deposits", status], queryFn: async () => (await supabase.from("bank_deposits").select("*, company_bank_accounts(bank_name, account_number)").eq("status", status).order("created_at")).data ?? [] });
  const [form, setForm] = useState<Record<string, { amt: string; note: string }>>({});
  return (
    <Panel title="Bank transfer verification" action={<select className="h-8 rounded-md border bg-background px-2 text-xs" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>{["pending", "approved", "rejected"].map((o) => <option key={o}>{o}</option>)}</select>}>
      {!q.data?.length ? <Empty>Nothing here.</Empty> : q.data.map((d) => {
        const f = form[d.id] ?? { amt: String(d.amount), note: "" };
        const set = (p: Partial<typeof f>) => setForm({ ...form, [d.id]: { ...f, ...p } });
        const bank = d.company_bank_accounts as { bank_name: string; account_number: string } | null;
        return (
          <div key={d.id} className="flex flex-col gap-3 border-b p-5 text-sm last:border-0 sm:flex-row">
            <Proof path={d.proof_path} />
            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap justify-between gap-2"><p className="num">{fmtAmount(d.amount, 2)} {d.currency} · ref {d.reference}</p><StatusBadge status={d.status} /></div>
              <p className="text-xs text-muted-foreground">Into {bank?.bank_name} {bank?.account_number} · user {short(d.user_id, 4)} · {fmtDate(d.created_at)}</p>
              {d.status !== "pending" && <p className="text-xs">Received {fmtAmount(d.verified_amount, 2)} · {d.review_note}</p>}
              {canAct && d.status === "pending" && (
                <div className="grid gap-2 pt-1 sm:grid-cols-[1fr_2fr_auto_auto]">
                  <Input placeholder="Amount received" value={f.amt} onChange={(e) => set({ amt: e.target.value })} />
                  <Input placeholder="Note" value={f.note} onChange={(e) => set({ note: e.target.value })} />
                  <Button size="sm" variant="accent" onClick={() => rpc("review_bank_deposit", { _id: d.id, _approve: true, _verified_amount: Number(f.amt), _note: f.note || null }, "Transfer approved and credited")}>Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => rpc("review_bank_deposit", { _id: d.id, _approve: false, _verified_amount: null, _note: f.note || "Transfer not found in our bank account" }, "Transfer rejected")}>Reject</Button>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">Confirm the money actually arrived in the company bank account before approving. The receipt picture alone is not proof of payment.</p>
    </Panel>
  );
}
