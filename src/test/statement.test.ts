import { describe, it, expect } from "vitest";
import { summarize } from "@/lib/statement";

describe("retirement statement summary", () => {
  it("balance is total added minus total released per asset", () => {
    const s = summarize([
      { asset_code: "USDT", credit: 100, debit: 0, created_at: "2026-01-01" },
      { asset_code: "USDT", credit: 0, debit: 30, created_at: "2026-02-01" },
      { asset_code: "BTC", credit: 0.5, debit: 0, created_at: "2026-02-01" },
    ]);
    expect(s.find((r) => r.asset === "USDT")).toEqual({ asset: "USDT", added: 100, released: 30, balance: 70 });
    expect(s.find((r) => r.asset === "BTC")?.balance).toBe(0.5);
  });
});
