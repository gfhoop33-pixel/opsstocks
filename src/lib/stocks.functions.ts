import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type StockQuote = { code: string; price: number; changePct: number; closes: number[]; currency: string };

// Indicative, delayed quotes from Yahoo Finance's public chart endpoint (no key). Display only.
export const getStockQuotes = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ codes: z.array(z.string().regex(/^[A-Z.]{1,8}$/)).max(30) }).parse(d))
  .handler(async ({ data }): Promise<StockQuote[]> => {
    const out = await Promise.all(
      data.codes.map(async (code) => {
        try {
          const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${code}?range=5d&interval=1h`, {
            headers: { "User-Agent": "Mozilla/5.0" },
          });
          if (!r.ok) return null;
          const j = (await r.json()) as {
            chart?: { result?: { meta: { regularMarketPrice: number; chartPreviousClose?: number; previousClose?: number; currency: string }; indicators: { quote: { close: (number | null)[] }[] } }[] };
          };
          const res = j.chart?.result?.[0];
          if (!res) return null;
          const price = res.meta.regularMarketPrice;
          const closes = (res.indicators.quote[0]?.close ?? []).filter((v): v is number => typeof v === "number");
          // 24h-style change vs. the close one trading day earlier (~7 hourly bars)
          const ref = closes.length > 8 ? closes[closes.length - 8]! : (res.meta.chartPreviousClose ?? price);
          return { code, price, changePct: ref ? ((price - ref) / ref) * 100 : 0, closes, currency: res.meta.currency };
        } catch {
          return null;
        }
      }),
    );
    return out.filter((q): q is StockQuote => !!q);
  });
