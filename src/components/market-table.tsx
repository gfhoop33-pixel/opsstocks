import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import { useCryptoMarkets } from "@/lib/market";
import { fmtUsd } from "@/lib/format";

export function Sparkline({ data, up }: { data: number[]; up: boolean }) {
  const pts = data.filter((_, i) => i % 4 === 0).map((v, i) => ({ i, v }));
  const color = up ? "var(--gain)" : "var(--loss)";
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={pts}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area type="monotone" dataKey="v" stroke={color} fill={color} fillOpacity={0.08} strokeWidth={1.5} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CryptoMarketTable() {
  const { data, isLoading, error } = useCryptoMarkets();
  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Loading live prices…</div>;
  if (error || !data) return <div className="p-6 text-sm text-muted-foreground">Live market data is temporarily unavailable.</div>;
  return (
    <div className="divide-y">
      <div className="hidden grid-cols-[1.4fr_1fr_1fr_1fr_120px] px-5 py-3 text-xs text-muted-foreground md:grid">
        <span>Asset</span><span className="text-right">Price</span><span className="text-right">24h</span><span className="text-right">Market cap</span><span className="text-right">7d</span>
      </div>
      {data.map((c) => {
        const ch = c.price_change_percentage_24h ?? 0;
        return (
          <div key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-2 px-5 py-4 md:grid-cols-[1.4fr_1fr_1fr_1fr_120px]">
            <div className="flex items-center gap-3">
              <img src={c.image} alt="" className="h-7 w-7" />
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs uppercase text-muted-foreground">{c.symbol}</p>
              </div>
            </div>
            <div className="text-right md:contents">
              <p className="num text-sm md:text-right">{fmtUsd(c.current_price)}</p>
              <p className={`num text-xs md:text-right md:text-sm ${ch >= 0 ? "text-gain" : "text-loss"}`}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}%</p>
            </div>
            <p className="num hidden text-right text-sm text-muted-foreground md:block">${(c.market_cap / 1e9).toFixed(1)}B</p>
            <div className="hidden h-9 md:block">{c.sparkline_in_7d && <Sparkline data={c.sparkline_in_7d.price} up={ch >= 0} />}</div>
          </div>
        );
      })}
    </div>
  );
}
