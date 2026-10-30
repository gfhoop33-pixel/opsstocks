export function fmtAmount(v: number | string | null | undefined, max = 8) {
  const n = Number(v ?? 0);
  return n.toLocaleString("en-US", { maximumFractionDigits: max });
}
export function fmtUsd(v: number | null | undefined) {
  if (v == null) return "—";
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: v < 1 ? 4 : 2 });
}
export function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}
export function short(s: string | null | undefined, n = 8) {
  if (!s) return "—";
  return s.length > n * 2 + 3 ? `${s.slice(0, n)}…${s.slice(-n)}` : s;
}
export function errMsg(e: unknown) {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: string }).message);
  return "Something went wrong";
}
