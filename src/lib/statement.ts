// Builds a Retirement Savings PDF statement from real ledger entries.
export type StatementEntry = { asset_code: string; debit: number | string; credit: number | string; created_at: string };

export function summarize(entries: StatementEntry[]) {
  const m = new Map<string, { added: number; released: number; balance: number }>();
  for (const e of entries) {
    const r = m.get(e.asset_code) ?? { added: 0, released: 0, balance: 0 };
    r.added += Number(e.credit); r.released += Number(e.debit);
    r.balance = r.added - r.released;
    m.set(e.asset_code, r);
  }
  return [...m.entries()].map(([asset, v]) => ({ asset, ...v }));
}

export async function buildRetirementStatement(opts: { name: string; email: string; unlockDate: string; openedAt: string; entries: StatementEntry[] }) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.1, 0.1), muted = rgb(0.47, 0.47, 0.44), line = rgb(0.92, 0.92, 0.89);
  const clean = (s: string) => s.replace(/[^\x20-\x7E]/g, "?");
  const d = (s: string) => new Date(s).toLocaleDateString("en-US", { dateStyle: "medium" });
  const n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 8 });
  let page = doc.addPage([595, 842]);
  let y = 0;
  const header = () => {
    page.drawRectangle({ x: 0, y: 782, width: 595, height: 60, color: ink });
    page.drawRectangle({ x: 40, y: 800, width: 22, height: 22, color: rgb(0.84, 0.94, 0) });
    page.drawText("Ops Stock", { x: 72, y: 806, size: 16, font: bold, color: rgb(0.97, 0.97, 0.95) });
    page.drawText("Retirement Savings statement", { x: 330, y: 806, size: 11, font, color: rgb(0.8, 0.8, 0.76) });
    y = 750;
  };
  const text = (t: string, x: number, size = 10, f = font, c = ink) => page.drawText(clean(t), { x, y, size, font: f, color: c });
  const ensure = (h: number) => { if (y - h < 60) { page = doc.addPage([595, 842]); header(); } };
  header();
  text(opts.name || opts.email, 40, 13, bold); y -= 16;
  text(opts.email, 40, 10, font, muted); y -= 14;
  text(`Statement date: ${d(new Date().toISOString())}   Opened: ${d(opts.openedAt)}   Unlocks: ${d(opts.unlockDate)}`, 40, 9, font, muted); y -= 32;

  text("Balance summary", 40, 12, bold); y -= 18;
  const cols = [40, 200, 320, 440];
  ["Asset", "Total added", "Total released", "Balance"].forEach((h, i) => text(h, cols[i]!, 9, bold, muted)); y -= 8;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, color: line }); y -= 14;
  const sum = summarize(opts.entries);
  if (!sum.length) { text("No savings yet.", 40, 10, font, muted); y -= 14; }
  for (const r of sum) { [r.asset, n(r.added), n(r.released), n(r.balance)].forEach((v, i) => text(v, cols[i]!, 10, i === 3 ? bold : font)); y -= 16; }
  y -= 20;

  text("Contribution activity", 40, 12, bold); y -= 18;
  const ac = [40, 160, 380];
  ["Date", "Description", "Amount"].forEach((h, i) => text(h, ac[i]!, 9, bold, muted)); y -= 8;
  page.drawLine({ start: { x: 40, y }, end: { x: 555, y }, color: line }); y -= 14;
  if (!opts.entries.length) { text("No activity yet.", 40, 10, font, muted); y -= 14; }
  for (const e of [...opts.entries].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    ensure(16);
    const inn = Number(e.credit) > 0;
    text(d(e.created_at), ac[0]!); text(inn ? "Added from wallet" : "Released to wallet", ac[1]!);
    text(`${inn ? "+" : "-"}${n(Number(inn ? e.credit : e.debit))} ${e.asset_code}`, ac[2]!); y -= 16;
  }
  ensure(40); y -= 20;
  text("Figures come from the Ops Stock ledger at the time this statement was created.", 40, 8, font, muted); y -= 11;
  text("This savings account is not a 401(k) and is not held by Fidelity or any plan custodian.", 40, 8, font, muted);
  return new Blob([await doc.save() as BlobPart], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
