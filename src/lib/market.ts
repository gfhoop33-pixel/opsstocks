import { useQuery } from "@tanstack/react-query";

// Public, keyless market data from CoinGecko. Prices are indicative only.
export const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  SOL: "solana",
};

export type CoinMarket = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_percentage_24h: number | null;
  sparkline_in_7d?: { price: number[] };
};

export function useCryptoMarkets() {
  return useQuery({
    queryKey: ["cg-markets"],
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
    queryFn: async (): Promise<CoinMarket[]> => {
      const ids = Object.values(COINGECKO_IDS).join(",");
      const r = await fetch(
        `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&sparkline=true&price_change_percentage=24h`,
      );
      if (!r.ok) throw new Error("Market data unavailable");
      return r.json();
    },
  });
}

export function priceFor(markets: CoinMarket[] | undefined, code: string) {
  const id = COINGECKO_IDS[code];
  return markets?.find((m) => m.id === id)?.current_price;
}
