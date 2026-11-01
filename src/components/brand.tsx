import { Link } from "@tanstack/react-router";

export function Logo({ onNavy = false }: { onNavy?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-accent-foreground">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M4 16l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`font-display text-[17px] font-semibold tracking-tight ${onNavy ? "text-navy-foreground" : "text-foreground"}`}>
        Ops Stock
      </span>
    </Link>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-warning/15 text-warning",
    approved: "bg-accent/15 text-accent-ink",
    completed: "bg-accent/15 text-accent-ink",
    rejected: "bg-destructive/10 text-destructive",
    cancelled: "bg-muted text-muted-foreground",
    not_submitted: "bg-muted text-muted-foreground",
    open: "bg-warning/15 text-warning",
    answered: "bg-accent/15 text-accent-ink",
    closed: "bg-muted text-muted-foreground",
  };
  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${map[status] ?? "bg-muted text-muted-foreground"}`}>
      {status.replace("_", " ")}
    </span>
  );
}
