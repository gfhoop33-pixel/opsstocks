export type BalanceAdjustmentOperation = "credit" | "debit";

export function balanceAdjustmentError(input: {
  operation: BalanceAdjustmentOperation;
  amount: string;
  availableBalance: number;
  reason: string;
}) {
  const amount = Number(input.amount.trim());
  if (!input.amount.trim() || !Number.isFinite(amount) || amount <= 0) {
    return "Enter an amount greater than zero.";
  }
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 500) {
    return "Enter a reason between 3 and 500 characters.";
  }
  if (input.operation === "debit" && amount > input.availableBalance) {
    return "Deduction exceeds the available balance.";
  }
  return null;
}