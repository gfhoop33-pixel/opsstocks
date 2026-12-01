import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/brand";
import { fmtAmount, fmtDate, short, errMsg } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BankWithdraw } from "@/components/bank-transfers";

export const Route = createFileRoute("/_authenticated/app/withdraw")({ component: Withdraw });

function Withdraw() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const balances = useQuery({
    queryKey: ["balances", user.id],
    queryFn: async () => (await supabase.from("account_balances").select("*").eq("user_id", user.id)).data ?? [],
  });
  const history = useQuery({
    queryKey: ["my-withdrawals", user.id],
    queryFn: async () => (await supabase.from("withdrawals").select("*").eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [],
  });
  const [asset, setAsset] = useState("");
  const [network, setNetwork] = useState("");
  const [dest, setDest] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [idem, setIdem] = useState(() => crypto.randomUUID());
  const bal = balances.data?.find((b) => b.asset_code === asset);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!asset) { toast.error("Choose an asset"); return; }
    if (!network.trim()) { toast.error("Enter the network"); return; }
    if (!/^[A-Za-z0-9:_-]{20,128}$/.test(dest.trim())) { toast.error("Enter a valid destination address"); return; }
    if (!(amt > 0)) { toast.error("Enter an amount"); return; }
    if (bal && amt > Number(bal.available)) { toast.error("Amount exceeds available balance"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("request_withdrawal", { _asset: asset, _network: network.trim(), _destination: dest.trim(), _amount: amt, _idem: idem });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Withdrawal requested — funds reserved");
    setIdem(crypto.randomUUID()); setAmount(""); setDest("");
    qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
    qc.invalidateQueries({ queryKey: ["balances"] });
  }

  async function cancel(id: string) {
    const { error } = await supabase.rpc("cancel_withdrawal", { _id: id });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Withdrawal cancelled");
    qc.invalidateQueries({ queryKey: ["my-withdrawals"] });
    qc.invalidateQueries({ queryKey: ["balances"] });
  }

  return (
    <>
      <PageTitle title="Withdraw" sub="Requested funds are reserved immediately and released only after administrator approval." />
      <Tabs defaultValue="crypto">
      <TabsList className="mb-4"><TabsTrigger value="crypto">Crypto</TabsTrigger><TabsTrigger value="bank">Bank account</TabsTrigger></TabsList>
      <TabsContent value="bank"><BankWithdraw userId={user.id} balances={balances.data ?? []} /></TabsContent>
      <TabsContent value="crypto">
      <Panel title="New crypto withdrawal">
        <form onSubmit={submit} className="grid gap-4 p-5 md:grid-cols-2">
          <div className="space-y-1.5 md:col-span-2">
            <Label>Asset</Label>
            <div className="flex flex-wrap gap-2">
              {(balances.data ?? []).filter((b) => Number(b.available) > 0 && b.asset_code !== "USD").map((b) => (
                <Button key={b.asset_code} type="button" size="sm" variant={asset === b.asset_code ? "default" : "outline"} onClick={() => setAsset(b.asset_code!)}>
                  {b.asset_code} <span className="num text-xs opacity-70">{fmtAmount(b.available)}</span>
                </Button>
              ))}
              {!balances.data?.some((b) => Number(b.available) > 0) && <p className="text-sm text-muted-foreground">You have no available balance to withdraw.</p>}
            </div>
          </div>
          <div className="space-y-1.5"><Label>Network</Label><Input value={network} onChange={(e) => setNetwork(e.target.value)} maxLength={40} placeholder="e.g. Bitcoin, ERC-20, TRC-20" /></div>
          <div className="space-y-1.5"><Label>Amount</Label><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></div>
          <div className="space-y-1.5 md:col-span-2"><Label>Destination address</Label><Input className="num" value={dest} onChange={(e) => setDest(e.target.value)} maxLength={128} /></div>
          <div className="md:col-span-2">
            <Button disabled={busy || !asset}>Request withdrawal</Button>
            <p className="mt-2 text-xs text-muted-foreground">Identity verification must be approved. Large withdrawals require approval from two administrators.</p>
          </div>
        </form>
      </Panel>
      </TabsContent>
      </Tabs>
      <div className="mt-4">
        <Panel title="Withdrawal history">
          {!history.data?.length ? <Empty>No withdrawals yet.</Empty> : (
            <div className="divide-y">
              {history.data.map((w) => (
                <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="num">{fmtAmount(w.amount)} {w.asset_code} <span className="text-xs text-muted-foreground">· {w.network}</span></p>
                    <p className="num text-xs text-muted-foreground">to {w.bank_account_id ? w.destination_address.replace(/\d(?=\d{4})/g, "•") : short(w.destination_address)} · {fmtDate(w.created_at)}</p>
                    {w.tx_hash && <p className="num text-xs text-muted-foreground">{w.bank_account_id ? "ref" : "tx"} {short(w.tx_hash)}</p>}
                    {w.requires_dual_approval && w.status === "pending" && <p className="text-xs text-muted-foreground">Dual approval · {w.first_approver ? "1 of 2" : "0 of 2"}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {w.status === "pending" && !w.first_approver && <Button size="sm" variant="ghost" onClick={() => cancel(w.id)}>Cancel</Button>}
                    <StatusBadge status={w.status} />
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
