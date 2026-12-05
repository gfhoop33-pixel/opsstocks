import { describe, expect, it } from "vitest";
import { balanceAdjustmentError } from "@/lib/admin-balance";

describe("super-admin wallet adjustment validation", () => {
  it("rejects zero or negative adjustments", () => {
    expect(balanceAdjustmentError({ operation: "credit", amount: "0", availableBalance: 0, reason: "Gift" })).not.toBeNull();
    expect(balanceAdjustmentError({ operation: "debit", amount: "-5", availableBalance: 20, reason: "Correction" })).not.toBeNull();
  });

  it("allows credits even when the customer has no wallet balance", () => {
    expect(balanceAdjustmentError({ operation: "credit", amount: "25", availableBalance: 0, reason: "Promotional credit" })).toBeNull();
  });

  it("rejects a deduction larger than the available balance", () => {
    expect(balanceAdjustmentError({ operation: "debit", amount: "21", availableBalance: 20, reason: "Correction" })).toBe("Deduction exceeds the available balance.");
  });

  it("allows a deduction equal to the available balance", () => {
    expect(balanceAdjustmentError({ operation: "debit", amount: "20", availableBalance: 20, reason: "Account correction" })).toBeNull();
  });

  it("requires a reason", () => {
    expect(balanceAdjustmentError({ operation: "credit", amount: "25", availableBalance: 0, reason: " " })).toBe("Enter a reason between 3 and 500 characters.");
  });
});