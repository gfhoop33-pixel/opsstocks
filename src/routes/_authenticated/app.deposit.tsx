import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/brand";
import { fmtAmount, fmtDate, short, errMsg } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BankDeposit } from "@/components/bank-transfers";

export const Route = createFileRoute("/_authenticated/app/deposit")({ component: Deposit });

function Deposit() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const addresses = useQuery({
    queryKey: ["deposit-addresses"],
    queryFn: async () => (await supabase.from("deposit_addresses").select("*, assets!inner(deposits_enabled, is_active)").eq("is_active", true).eq("assets.deposits_enabled", true)).data ?? [],
  });
  const history = useQuery({
    queryKey: ["my-deposits", user.id],
    queryFn: async () => (await supabase.from("deposits").select("*").eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [],
  });
  const assets = useMemo(() => [...new Set((addresses.data ?? []).map((a) => a.asset_code))], [addresses.data]);
  const [asset, setAsset] = useState<string>("");
  const [addrId, setAddrId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);
  const networks = (addresses.data ?? []).filter((a) => a.asset_code === asset);
  const selected = networks.find((n) => n.id === addrId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!selected) { toast.error("Choose an asset and network"); return; }
    if (!(amt > 0)) { toast.error("Enter the amount you sent"); return; }
    if (!/^(0x)?[A-Za-z0-9]{32,128}$/.test(hash.trim())) { toast.error("Enter a valid transaction hash"); return; }
    setBusy(true);
    const { error } = await supabase.rpc("submit_deposit", { _address_id: selected.id, _amount: amt, _tx_hash: hash.trim() });
    setBusy(false);
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Submitted for verification");
    setAmount(""); setHash("");
    qc.invalidateQueries({ queryKey: ["my-deposits"] });
  }

  return (
    <>
      <PageTitle title="Deposit" sub="Send crypto or make a bank transfer, then submit the details for verification." />
      <Tabs defaultValue="crypto">
      <TabsList className="mb-4"><TabsTrigger value="crypto">Crypto</TabsTrigger><TabsTrigger value="bank">Bank transfer</TabsTrigger></TabsList>
      <TabsContent value="bank"><BankDeposit userId={user.id} /></TabsContent>
      <TabsContent value="crypto">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="1 · Get the receiving address">
          <div className="space-y-4 p-5">
            {!assets.length && <p className="text-sm text-muted-foreground">Deposits are not available yet. Receiving addresses are being configured by our finance team.</p>}
            {!!assets.length && (
              <>
                <div className="flex flex-wrap gap-2">
                  {assets.map((a) => (
                    <Button key={a} type="button" size="sm" variant={a === asset ? "default" : "outline"} onClick={() => { setAsset(a); setAddrId(""); }}>{a}</Button>
                  ))}
                </div>
                {asset && (
                  <div className="flex flex-wrap gap-2">
                    {networks.map((n) => (
                      <Button key={n.id} type="button" size="sm" variant={n.id === addrId ? "accent" : "outline"} onClick={() => setAddrId(n.id)}>{n.network}</Button>
                    ))}
                  </div>
                )}
                {selected && (
                  <div className="rounded-lg border bg-secondary p-4">
                    <p className="eyebrow text-muted-foreground">{selected.asset_code} · {selected.network}</p>
                    <div className="mt-2 flex items-start gap-2">
                      <p className="num flex-1 break-all text-sm">{selected.address}</p>
                      <button type="button" aria-label="Copy" onClick={() => { navigator.clipboard.writeText(selected.address); toast.success("Address copied"); }}><Copy className="h-4 w-4" /></button>
                    </div>
                    {selected.memo && <p className="mt-2 text-sm">Memo / tag: <span className="num">{selected.memo}</span></p>}
                    <p className="mt-3 flex gap-2 text-xs text-muted-foreground"><AlertTriangle className="h-4 w-4 shrink-0 text-warning" />Send only {selected.asset_code} on the {selected.network} network. Funds sent on another network may be lost.</p>
                  </div>
                )}
              </>
            )}
          </div>
        </Panel>
        <Panel title="2 · Submit your transaction">
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="space-y-1.5"><Label>Amount sent {asset && `(${asset})`}</Label><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></div>
            <div className="space-y-1.5"><Label>Transaction hash</Label><Input className="num" value={hash} onChange={(e) => setHash(e.target.value)} maxLength={130} placeholder="0x…" /></div>
            <p className="text-xs text-muted-foreground">Your account is credited only after our team verifies this transaction on-chain. Screenshots are not accepted as proof.</p>
            <Button className="w-full" disabled={busy || !selected}>Submit for verification</Button>
          </form>
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="Deposit history">
          {!history.data?.length ? <Empty>No deposits yet.</Empty> : (
            <div className="divide-y">
              {history.data.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div>
                    <p className="num">{fmtAmount(d.verified_amount ?? d.amount)} {d.asset_code} <span className="text-xs text-muted-foreground">· {d.network}</span></p>
                    <p className="num text-xs text-muted-foreground">{short(d.tx_hash)} · {fmtDate(d.created_at)}</p>
                    {d.review_note && <p className="text-xs text-muted-foreground">{d.review_note}</p>}
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      </TabsContent>
      </Tabs>
    </>
  );
}
