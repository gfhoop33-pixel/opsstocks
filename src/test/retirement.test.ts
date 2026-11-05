import { describe, it, expect } from "vitest";
import { projectBalance, requiredMonthly, employerMatch } from "@/lib/retirement";

describe("retirement math", () => {
  it("zero return is plain sum", () => {
    expect(projectBalance({ current: 1000, monthly: 100, annualReturn: 0, years: 10 })).toBe(13000);
  });
  it("required monthly reaches the goal", () => {
    const m = requiredMonthly({ current: 10000, goal: 500000, annualReturn: 0.06, years: 30 });
    expect(projectBalance({ current: 10000, monthly: m, annualReturn: 0.06, years: 30 })).toBeCloseTo(500000, 0);
  });
  it("match capped at plan limit", () => {
    expect(employerMatch(100000, 0.1, 0.5, 0.06)).toBe(3000);
  });
});
