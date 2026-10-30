import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { CryptoMarketTable } from "@/components/market-table";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/markets")({
  head: () => ({
    meta: [
      { title: "Markets — Ops Stock" },
      { name: "description", content: "Live crypto prices and the equities available on Ops Stock." },
      { property: "og:title", content: "Markets — Ops Stock" },
      { property: "og:description", content: "Live crypto prices and supported equities." },
    ],
  }),
  component: Markets,
});

function Markets() {
  const stocks = useQuery({
    queryKey: ["assets", "stock"],
    queryFn: async () => (await supabase.from("assets").select("*").eq("asset_class", "stock").eq("is_active", true).order("code")).data ?? [],
  });
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="text-3xl font-semibold">Markets</h1>
        <div className="mt-8 overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-4"><h2 className="font-semibold">Crypto</h2></div>
          <CryptoMarketTable />
        </div>
        <div className="mt-8 overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Equities</h2>
            <p className="text-xs text-muted-foreground">Real-time equity quotes appear once a licensed market data provider is connected.</p>
          </div>
          <div className="divide-y">
            {stocks.data?.map((s) => (
              <div key={s.code} className="flex items-center justify-between px-5 py-4">
                <div><p className="text-sm font-medium">{s.name}</p><p className="num text-xs text-muted-foreground">{s.code}</p></div>
                <span className="text-xs text-muted-foreground">Quote pending provider</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
