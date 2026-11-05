// Illustrative 401(k) planning math. Demo only — not financial advice.
export function projectBalance(opts: { current: number; monthly: number; annualReturn: number; years: number }) {
  const { current, monthly, annualReturn, years } = opts;
  const r = annualReturn / 12;
  const n = Math.max(0, Math.round(years * 12));
  if (r === 0) return current + monthly * n;
  const g = Math.pow(1 + r, n);
  return current * g + monthly * ((g - 1) / r);
}

export function requiredMonthly(opts: { current: number; goal: number; annualReturn: number; years: number }) {
  const { current, goal, annualReturn, years } = opts;
  const r = annualReturn / 12;
  const n = Math.max(1, Math.round(years * 12));
  const g = r === 0 ? 1 : Math.pow(1 + r, n);
  const remaining = goal - current * g;
  if (remaining <= 0) return 0;
  return r === 0 ? remaining / n : remaining / ((g - 1) / r);
}

/** Employer match: matchRate of employee contributions, up to capPct of salary. */
export function employerMatch(salary: number, employeePct: number, matchRate: number, capPct: number) {
  return salary * Math.min(employeePct, capPct) * matchRate;
}
