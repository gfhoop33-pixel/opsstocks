import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Landmark, Trash2, ImageUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/brand";
import { fmtAmount, fmtDate, errMsg } from "@/lib/format";

const MAX_IMG = 10 * 1024 * 1024;

export function BankDeposit({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const banks = useQuery({ queryKey: ["company-banks"], queryFn: async () => (await supabase.from("company_bank_accounts").select("*").eq("is_active", true)).data ?? [] });
  const history = useQuery({ queryKey: ["my-bank-deposits", userId], queryFn: async () => (await supabase.from("bank_deposits").select("*").eq("user_id", userId).order("created_at", { ascending: false })).data ?? [] });
  const [bankId, setBankId] = useState("");
  const [amount, setAmount] = useState("");
  const [ref, setRef] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const bank = banks.data?.find((b) => b.id === bankId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!bank) { toast.error("Choose the bank account you paid into"); return; }
    if (!(amt > 0)) { toast.error("Enter the amount you sent"); return; }
    if (ref.trim().length < 4 || ref.length > 80) { toast.error("Enter the transfer reference from your bank"); return; }
    if (!file || !file.type.startsWith("image/")) { toast.error("Upload a picture of your transfer receipt"); return; }
    if (file.size > MAX_IMG) { toast.error("Picture must be under 10 MB"); return; }
    setBusy(true);
    const ext = (file.name.split(".").pop() ?? "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 5) || "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("transfer-proofs").upload(path, file, { contentType: file.type });
    if (up.error) { setBusy(false); toast.error(errMsg(up.error)); return; }
    const { error } = await supabase.rpc("submit_bank_deposit", { _bank_account_id: bank.id, _amount: amt, _reference: ref.trim(), _proof_path: path });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Bank transfer submitted for verification");
    setAmount(""); setRef(""); setFile(null);
    qc.invalidateQueries({ queryKey: ["my-bank-deposits"] });
  }

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="1 · Pay into our bank account">
          <div className="space-y-4 p-5 text-sm">
            {!banks.data?.length ? <p className="text-muted-foreground">Bank transfers aren't available yet. Our finance team is setting up the receiving account.</p> : (
              <>
                <div className="flex flex-wrap gap-2">
                  {banks.data.map((b) => <Button key={b.id} type="button" size="sm" variant={b.id === bankId ? "default" : "outline"} onClick={() => setBankId(b.id)}><Landmark className="mr-1.5 h-4 w-4" />{b.bank_name} · {b.currency}</Button>)}
                </div>
                {bank && (
                  <div className="space-y-2 rounded-lg border bg-secondary p-4">
                    {([["Bank", bank.bank_name], ["Account name", bank.account_name], ["Account number", bank.account_number], ["Routing / sort code", bank.routing_code], ["SWIFT / BIC", bank.swift_code], ["Currency", bank.currency]] as const).filter(([, v]) => v).map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">{k}</span>
                        <span className="num flex items-center gap-2 text-right">{v}<button type="button" aria-label={`Copy ${k}`} onClick={() => { navigator.clipboard.writeText(String(v)); toast.success("Copied"); }}><Copy className="h-3.5 w-3.5" /></button></span>
                      </div>
                    ))}
                    {bank.instructions && <p className="pt-2 text-xs text-muted-foreground">{bank.instructions}</p>}
                  </div>
                )}
              </>
            )}
          </div>
        </Panel>
        <Panel title="2 · Upload your receipt">
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="space-y-1.5"><Label>Amount sent {bank && `(${bank.currency})`}</Label><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></div>
            <div className="space-y-1.5"><Label>Transfer reference</Label><Input value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} placeholder="Reference shown on your bank receipt" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="proof">Picture of transfer receipt</Label>
              <label htmlFor="proof" className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed bg-secondary/50 p-4 text-sm hover:bg-secondary">
                <ImageUp className="h-5 w-5 text-muted-foreground" /><span className="truncate">{file ? file.name : "Choose a photo or screenshot"}</span>
              </label>
              <input id="proof" type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
            <p className="text-xs text-muted-foreground">Your wallet is credited only after our team confirms the money arrived in our bank account. The picture helps us find it faster.</p>
            <Button className="w-full" disabled={busy || !bank}>{busy ? "Submitting…" : "Submit for verification"}</Button>
          </form>
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="Bank transfer history">
          {!history.data?.length ? <Empty>No bank transfers yet.</Empty> : (
            <div className="divide-y">
              {history.data.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div>
                    <p className="num">{fmtAmount(d.verified_amount ?? d.amount, 2)} {d.currency}</p>
                    <p className="text-xs text-muted-foreground">Ref {d.reference} · {fmtDate(d.created_at)}</p>
                    {d.review_note && <p className="text-xs text-muted-foreground">{d.review_note}</p>}
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

type Bal = { asset_code: string | null; available: number | null };

export function BankWithdraw({ userId, balances }: { userId: string; balances: Bal[] }) {
  const qc = useQueryClient();
  const accounts = useQuery({ queryKey: ["my-bank-accounts", userId], queryFn: async () => (await supabase.from("customer_bank_accounts").select("*").eq("user_id", userId).order("created_at")).data ?? [] });
  const [form, setForm] = useState({ bank_name: "", account_name: "", account_number: "", routing_code: "", swift_code: "", country: "" });
  const [accId, setAccId] = useState("");
  const [asset, setAsset] = useState("");
  const [amount, setAmount] = useState("");
  const [idem, setIdem] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const avail = balances.filter((b) => Number(b.available) > 0);
  const bal = avail.find((b) => b.asset_code === asset);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const f = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as typeof form;
    if (f.bank_name.length < 2 || f.account_name.length < 2) { toast.error("Enter the bank and account holder name"); return; }
    if (!/^[A-Za-z0-9 -]{4,40}$/.test(f.account_number)) { toast.error("Enter a valid account number or IBAN"); return; }
    const { error } = await supabase.from("customer_bank_accounts").insert({ user_id: userId, ...f, routing_code: f.routing_code || null, swift_code: f.swift_code || null, country: f.country || null });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Bank account saved");
    setForm({ bank_name: "", account_name: "", account_number: "", routing_code: "", swift_code: "", country: "" });
    qc.invalidateQueries({ queryKey: ["my-bank-accounts"] });
  }
  async function remove(id: string) {
    const { error } = await supabase.from("customer_bank_accounts").delete().eq("id", id);
    if (error) { toast.error("This account is linked to a withdrawal and can't be removed"); return; }
    if (accId === id) setAccId("");
    qc.invalidateQueries({ queryKey: ["my-bank-accounts"] });
  }
  async function request(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!accId) { toast.error("Choose a bank account"); return; }
    if (!asset) { toast.error("Choose a balance"); return; }
    if (!(amt > 0) || (bal && amt > Number(bal.available))) { toast.error("Enter a valid amount"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("request_bank_withdrawal", { _asset: asset, _bank_account_id: accId, _amount: amt, _idem: idem });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Bank withdrawal requested — funds reserved");
    setIdem(crypto.randomUUID()); setAmount("");
    qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
    qc.invalidateQueries({ queryKey: ["balances"] });
  }
  const field = (k: keyof typeof form, label: string, ph = "") => (
    <div className="space-y-1.5"><Label>{label}</Label><Input value={form[k]} maxLength={k === "swift_code" ? 20 : k === "account_number" ? 40 : 100} placeholder={ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Your bank accounts">
        <div className="divide-y">
          {!accounts.data?.length && <Empty>No bank account saved yet. Add one below.</Empty>}
          {accounts.data?.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-2 px-5 py-3 text-sm">
              <div className="min-w-0"><p className="font-medium">{a.bank_name}</p><p className="num truncate text-xs text-muted-foreground">{a.account_name} · ••••{a.account_number.slice(-4)}</p></div>
              <Button size="sm" variant="ghost" aria-label="Remove bank account" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
        <form onSubmit={save} className="grid gap-3 border-t p-5 sm:grid-cols-2">
          {field("bank_name", "Bank name")}
          {field("account_name", "Account holder name")}
          {field("account_number", "Account number / IBAN")}
          {field("routing_code", "Routing / sort code (optional)")}
          {field("swift_code", "SWIFT / BIC (optional)")}
          {field("country", "Country (optional)")}
          <div className="sm:col-span-2"><Button type="submit" variant="outline">Save bank account</Button></div>
        </form>
      </Panel>
      <Panel title="Withdraw to bank">
        <form onSubmit={request} className="space-y-4 p-5 text-sm">
          <div className="space-y-1.5">
            <Label>Send to</Label>
            <select className="h-10 w-full rounded-xl border bg-card px-3" value={accId} onChange={(e) => setAccId(e.target.value)}>
              <option value="">Choose a saved account…</option>
              {accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.bank_name} · ••••{a.account_number.slice(-4)}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>From balance</Label>
            {!avail.length ? <p className="text-muted-foreground">You have no available balance to withdraw.</p> : (
              <div className="flex flex-wrap gap-2">
                {avail.map((b) => <Button key={b.asset_code} type="button" size="sm" variant={asset === b.asset_code ? "default" : "outline"} onClick={() => setAsset(b.asset_code!)}>{b.asset_code} <span className="num text-xs opacity-70">{fmtAmount(b.available)}</span></Button>)}
              </div>
            )}
          </div>
          <div className="space-y-1.5"><Label>Amount</Label><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></div>
          <Button disabled={busy || !accId || !asset}>{busy ? "Requesting…" : "Request bank withdrawal"}</Button>
          <p className="text-xs text-muted-foreground">Funds are reserved right away and paid out by our finance team after approval. Identity verification must be approved.</p>
        </form>
      </Panel>
    </div>
  );
}
