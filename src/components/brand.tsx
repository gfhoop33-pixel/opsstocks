import { Link } from "@tanstack/react-router";

export function Logo({ onNavy = false }: { onNavy?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-foreground">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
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
  const good = "bg-accent/30 text-foreground";
  const wait = "bg-warning/15 text-warning";
  const map: Record<string, string> = {
    pending: wait, open: wait, submitted: wait, processing: wait,
    approved: good, completed: good, answered: good,
    rejected: "bg-destructive/10 text-destructive",
    cancelled: "bg-secondary text-muted-foreground",
    not_submitted: "bg-secondary text-muted-foreground",
    closed: "bg-secondary text-muted-foreground",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${map[status] ?? "bg-secondary text-muted-foreground"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status.replace(/_/g, " ")}
    </span>
  );
}
