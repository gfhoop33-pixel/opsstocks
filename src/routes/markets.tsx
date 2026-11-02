import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { CryptoMarketTable, Sparkline } from "@/components/market-table";
import { useStockQuotes } from "@/lib/stocks";
import { fmtUsd } from "@/lib/format";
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
  const quotes = useStockQuotes((stocks.data ?? []).map((s) => s.code));
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="text-3xl font-semibold">Markets</h1>
        <div className="mt-8 overflow-hidden card-surface">
          <div className="border-b px-5 py-4"><h2 className="font-semibold">Crypto</h2></div>
          <CryptoMarketTable />
        </div>
        <div className="mt-8 overflow-hidden card-surface">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Stocks</h2>
            <p className="text-xs text-muted-foreground">Indicative, delayed quotes from public market data.</p>
          </div>
          <div className="divide-y">
            {stocks.data?.map((s) => {
              const q = quotes.data?.find((x) => x.code === s.code);
              const up = (q?.changePct ?? 0) >= 0;
              return (
                <div key={s.code} className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-4 md:grid-cols-[1.4fr_1fr_1fr_120px]">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-[10px] font-semibold">{s.code.slice(0, 4)}</span>
                    <div><p className="text-sm font-medium">{s.name}</p><p className="num text-xs text-muted-foreground">{s.code}</p></div>
                  </div>
                  <div className="text-right md:contents">
                    <p className="num text-sm md:text-right">{q ? fmtUsd(q.price) : quotes.isLoading ? "…" : "—"}</p>
                    <p className={`num text-xs md:text-right md:text-sm ${up ? "text-gain" : "text-loss"}`}>{q ? `${up ? "+" : ""}${q.changePct.toFixed(2)}%` : ""}</p>
                  </div>
                  <div className="hidden h-9 md:block">{q && q.closes.length > 1 && <Sparkline data={q.closes} up={up} />}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
