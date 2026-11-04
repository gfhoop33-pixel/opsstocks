import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { ArrowRight, ShieldCheck, BookCheck, Landmark, Scale } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { CryptoMarketTable } from "@/components/market-table";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ops Stock — Invest in crypto and stocks with institutional controls" },
      { name: "description", content: "One account for digital assets and equities, with manually verified deposits, dual-approved withdrawals and a double-entry ledger." },
      { property: "og:title", content: "Ops Stock — Crypto & Stock Investment Platform" },
      { property: "og:description", content: "Manually verified deposits, dual-approved withdrawals and a double-entry ledger." },
    ],
  }),
  component: Index,
});

const pillars = [
  { icon: BookCheck, title: "Double-entry ledger", body: "Every balance is derived from immutable, balanced ledger entries. Nothing is ever edited in place." },
  { icon: ShieldCheck, title: "Verified deposits", body: "Funds are credited only after our finance team confirms the transaction on-chain — never from a screenshot." },
  { icon: Landmark, title: "Controlled withdrawals", body: "Requested funds are reserved instantly. Large withdrawals require two independent approvers." },
  { icon: Scale, title: "Authorized execution", body: "Investment orders are routed to licensed brokers and exchanges. We never simulate fills or returns." },
];

function isNativeApp() {
  const ua = navigator.userAgent;
  return (
    /; wv\)/.test(ua) ||
    /OpsStockApp/i.test(ua) ||
    "Capacitor" in window ||
    window.matchMedia("(display-mode: standalone)").matches ||
    new URLSearchParams(window.location.search).has("app")
  );
}

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    if (isNativeApp()) navigate({ to: "/launch", replace: true });
  }, [navigate]);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="hero-grid">
        <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 md:pb-28 md:pt-24">
          <p className="eyebrow text-accent-ink">Crypto · Equities · One account</p>
          <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] text-navy-foreground md:text-7xl">
            Invest in stocks and crypto with the controls of a custodian.
          </h1>
          <p className="mt-6 max-w-xl text-base text-navy-muted md:text-lg">
            Ops Stock pairs a clean investing experience with the financial discipline institutions expect — verified funding, reserved withdrawals and a ledger you can audit.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button variant="accent" size="lg" asChild>
              <Link to="/auth" search={{ mode: "signup" }}>Open an account <ArrowRight /></Link>
            </Button>
            <Button variant="navyOutline" size="lg" asChild><Link to="/how-it-works">How it works</Link></Button>
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-12 max-w-6xl px-5">
        <div className="card-surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="text-base font-semibold">Live crypto markets</h2>
              <p className="text-xs text-muted-foreground">Indicative prices from public market data</p>
            </div>
            <Link to="/markets" className="text-sm text-accent-ink hover:underline">All markets</Link>
          </div>
          <CryptoMarketTable />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <p className="eyebrow text-muted-foreground">Built for integrity</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold md:text-4xl">Every unit of value is accounted for.</h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-[22px] border bg-border sm:grid-cols-2">
          {pillars.map((p) => (
            <div key={p.title} className="bg-card p-7">
              <p.icon className="h-5 w-5 text-accent-ink" />
              <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mb-16 max-w-6xl overflow-hidden rounded-[28px] bg-navy">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-16 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold text-navy-foreground md:text-3xl">Open your account in minutes.</h2>
            <p className="mt-2 text-navy-muted">Verify your email, complete identity checks, and fund with crypto.</p>
          </div>
          <Button variant="accent" size="lg" asChild><Link to="/auth" search={{ mode: "signup" }}>Get started</Link></Button>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
