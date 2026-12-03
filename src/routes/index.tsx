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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-navy">
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-[12%] hidden w-px bg-navy-border lg:block" />
          <div className="mx-auto max-w-6xl px-5 pb-14 pt-14 md:pb-20 md:pt-20">
            <p className="motion-enter eyebrow text-accent">Crypto · Equities · One account</p>
            <h1 className="motion-enter motion-delay-1 mt-6 max-w-4xl text-5xl font-semibold leading-[1.02] text-navy-foreground sm:text-6xl md:text-7xl">
              Invest with <span className="text-accent">clarity.</span>
          </h1>
            <p className="motion-enter motion-delay-2 mt-6 max-w-xl text-base leading-7 text-navy-muted md:text-lg">
              A more considered way to invest in digital assets and equities, with clear funding, thoughtful controls and a ledger you can follow.
            </p>
            <div className="motion-enter motion-delay-2 mt-8 flex flex-wrap gap-3">
              <Button variant="accent" size="lg" asChild>
                <Link to="/auth" search={{ mode: "signup" }}>Open an account <ArrowRight /></Link>
              </Button>
              <Button variant="navyOutline" size="lg" asChild><Link to="/how-it-works">Explore the platform</Link></Button>
            </div>
            <div className="mt-12 grid max-w-3xl grid-cols-1 gap-4 border-t border-navy-border pt-5 text-sm sm:grid-cols-3 sm:gap-6">
              <p className="text-navy-muted"><span className="mb-1 block text-xs text-navy-foreground">01</span>One account, multiple markets</p>
              <p className="text-navy-muted"><span className="mb-1 block text-xs text-navy-foreground">02</span>Funding with clear review</p>
              <p className="text-navy-muted"><span className="mb-1 block text-xs text-navy-foreground">03</span>Activity you can follow</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14 md:py-20">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow text-accent-ink">A closer look</p>
              <h2 className="mt-2 text-2xl font-semibold md:text-3xl">Markets in focus</h2>
              <p className="mt-2 text-sm text-muted-foreground">Indicative digital asset prices from public market data.</p>
            </div>
            <Button variant="outline" size="sm" asChild><Link to="/markets">View all markets <ArrowRight /></Link></Button>
          </div>
          <div className="overflow-hidden rounded-lg border bg-card shadow-card">
            <CryptoMarketTable />
          </div>
        </section>

        <section className="border-y bg-secondary/60">
          <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
            <div className="max-w-2xl">
              <p className="eyebrow text-accent-ink">Built for integrity</p>
              <h2 className="mt-3 text-3xl font-semibold md:text-4xl">Every unit of value is accounted for.</h2>
            </div>
            <div className="mt-10 grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-2">
              {pillars.map((p, index) => (
                <div key={p.title} className="bg-card p-6 md:p-8">
                  <div className="flex items-center justify-between">
                    <p className="num text-xs text-muted-foreground">0{index + 1}</p>
                    <p.icon className="h-5 w-5 text-accent-ink" aria-hidden="true" />
                  </div>
                  <h3 className="mt-7 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-navy">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 md:flex-row md:items-center md:py-16">
            <div>
              <p className="eyebrow text-accent">Your next step</p>
              <h2 className="mt-3 text-2xl font-semibold text-navy-foreground md:text-3xl">Bring your investing into focus.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-navy-muted">Open an account to explore the platform and manage your market activity in one place.</p>
            </div>
            <Button variant="accent" size="lg" asChild><Link to="/auth" search={{ mode: "signup" }}>Get started <ArrowRight /></Link></Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
