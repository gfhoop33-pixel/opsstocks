import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security — Ops Stock" },
      { name: "description", content: "How Ops Stock protects accounts, funds and data." },
      { property: "og:title", content: "Security — Ops Stock" },
      { property: "og:description", content: "Account, ledger and operational security at Ops Stock." },
    ],
  }),
  component: Page,
});

const items = [
  ["Immutable ledger", "Ledger entries cannot be updated or deleted. Every transaction must balance before it is committed."],
  ["Database-level authorization", "Row-level security ensures customers can only ever read their own records. Financial actions run in protected, audited procedures."],
  ["Segregated duties", "Support, finance and super administrators hold separate permissions. Staff cannot approve their own requests."],
  ["Duplicate protection", "Transaction hashes are unique per network, and every ledger posting carries an idempotency key."],
  ["Audit trail", "Every sensitive action is recorded with the actor, time and details."],
  ["No exposed keys", "Private wallet keys and provider credentials never touch the browser."],
];

function Page() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="text-3xl font-semibold md:text-4xl">Security</h1>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {items.map(([t, b]) => (
            <div key={t} className="rounded-xl border bg-card p-6">
              <h2 className="text-base font-semibold">{t}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{b}</p>
            </div>
          ))}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
