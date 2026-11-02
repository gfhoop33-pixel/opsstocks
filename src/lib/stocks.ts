import { useQuery } from "@tanstack/react-query";
import { getStockQuotes } from "./stocks.functions";

export function useStockQuotes(codes: string[]) {
  const key = [...codes].sort().join(",");
  return useQuery({
    queryKey: ["stock-quotes", key],
    enabled: codes.length > 0,
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
    queryFn: () => getStockQuotes({ data: { codes } }),
  });
}
