import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How it works — Ops Stock" },
      { name: "description", content: "How deposits, withdrawals and investment orders work on Ops Stock." },
      { property: "og:title", content: "How it works — Ops Stock" },
      { property: "og:description", content: "Deposits, withdrawals and investment orders, step by step." },
    ],
  }),
  component: Page,
});

const flows = [
  { title: "Deposits", steps: ["Choose an asset and network to see our company receiving address.", "Send funds from your wallet.", "Submit the transaction hash and amount.", "Our finance team verifies the address, network, amount and confirmations on-chain.", "Approved deposits are credited through a balanced ledger entry."] },
  { title: "Withdrawals", steps: ["Enter a destination address, network and amount.", "Funds are reserved immediately so they can't be spent twice.", "Finance reviews the request — large amounts need two separate approvers.", "The transfer is executed through our custody provider.", "The on-chain hash is recorded and reconciled."] },
  { title: "Investing", steps: ["Browse crypto and equity markets and build a watchlist.", "Place an investment request.", "Requests are routed to an authorized broker or exchange.", "Positions are only recorded once the provider confirms execution."] },
];

function Page() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-4xl px-5 py-14">
        <h1 className="text-3xl font-semibold md:text-4xl">How it works</h1>
        <div className="mt-10 space-y-10">
          {flows.map((f) => (
            <section key={f.title} className="rounded-xl border bg-card p-6 md:p-8">
              <h2 className="text-xl font-semibold">{f.title}</h2>
              <ol className="mt-5 space-y-3">
                {f.steps.map((s, i) => (
                  <li key={i} className="flex gap-4 text-sm">
                    <span className="num grid h-6 w-6 shrink-0 place-items-center rounded bg-secondary text-xs">{i + 1}</span>
                    <span className="pt-0.5 text-muted-foreground">{s}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
