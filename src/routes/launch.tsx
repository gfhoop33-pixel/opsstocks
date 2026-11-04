import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, LineChart, PieChart, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import logoUrl from "@/assets/opsstock-logo.png";

export const Route = createFileRoute("/launch")({
  head: () => ({
    meta: [
      { title: "Welcome — Ops Stock app" },
      { name: "description", content: "Start investing in crypto and stocks with the Ops Stock app." },
      { property: "og:title", content: "Welcome — Ops Stock app" },
      { property: "og:description", content: "The Ops Stock mobile investing experience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Launch,
});

const slides = [
  { icon: TrendingUp, title: "Invest across markets", body: "Crypto and leading equities in one account, routed to authorized execution partners." },
  { icon: PieChart, title: "Manage your portfolio", body: "See allocation, holdings and verified balances from an auditable ledger." },
  { icon: LineChart, title: "Track performance", body: "Follow prices and portfolio movement with clear, honest charts." },
];

type Stage = "splash" | "welcome" | "onboarding";

function Launch() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>("splash");
  const [i, setI] = useState(0);

  useEffect(() => {
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minWait = new Promise((r) => setTimeout(r, reduce ? 300 : 2200));
    Promise.all([supabase.auth.getSession(), minWait]).then(([{ data }]) => {
      if (!alive) return;
      if (data.session) navigate({ to: "/app", replace: true });
      else setStage("welcome");
    });
    return () => { alive = false; };
  }, [navigate]);

  const S = slides[i] ?? slides[0]!;

  return (
    <div className="launch-root hero-grid relative flex min-h-[100dvh] flex-col overflow-hidden text-navy-foreground">
      {stage === "splash" && (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="launch-orbit relative h-40 w-40">
            <span className="launch-ring absolute inset-0 rounded-full border border-navy-border" />
            <span className="launch-ring launch-ring-2 absolute inset-4 rounded-full border border-navy-border" />
            <img src={logoUrl} alt="Ops Stock" className="launch-logo absolute inset-10 h-20 w-20 rounded-2xl shadow-2xl" />
          </div>
          <p className="launch-fade mt-8 text-2xl font-semibold tracking-tight">Ops Stock</p>
          <p className="launch-fade launch-delay eyebrow mt-2 text-navy-muted">Invest with discipline</p>
        </div>
      )}

      {stage === "welcome" && (
        <div key="w" className="launch-screen flex flex-1 flex-col px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5">
            <img src={logoUrl} alt="" className="h-8 w-8 rounded-lg" />
            <span className="font-semibold">Ops Stock</span>
          </div>
          <GrowthVisual />
          <h1 className="text-[2.1rem] font-semibold leading-[1.08]">Build wealth with clarity and control.</h1>
          <p className="mt-3 text-sm leading-relaxed text-navy-muted">Crypto and stocks in one account, with verified deposits and a ledger you can trust.</p>
          <div className="mt-8 space-y-3">
            <Button variant="accent" size="lg" className="h-12 w-full" onClick={() => { setI(0); setStage("onboarding"); }}>
              Get started <ArrowRight />
            </Button>
            <Button variant="navyOutline" size="lg" className="h-12 w-full" asChild><Link to="/auth">Sign in</Link></Button>
            <Link to="/auth" search={{ mode: "signup" }} className="block py-2 text-center text-sm text-navy-muted hover:text-navy-foreground">
              New here? <span className="text-accent">Create account</span>
            </Link>
          </div>
        </div>
      )}

      {stage === "onboarding" && (
        <div className="flex flex-1 flex-col px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
          <div className="flex justify-end">
            <Link to="/auth" search={{ mode: "signup" }} className="text-sm text-navy-muted">Skip</Link>
          </div>
          <div key={i} className="launch-screen flex flex-1 flex-col justify-center">
            <div className="mx-auto mb-10 flex h-36 w-36 items-center justify-center rounded-[2rem] border border-navy-border bg-navy-border/40">
              <S.icon className="h-14 w-14 text-accent" strokeWidth={1.5} />
            </div>
            <p className="eyebrow text-navy-muted">{`0${i + 1} / 03`}</p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight">{S.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-muted">{S.body}</p>
          </div>
          <div className="mb-6 flex gap-1.5">
            {slides.map((_, k) => (
              <button key={k} aria-label={`Step ${k + 1}`} onClick={() => setI(k)}
                className={`h-1.5 rounded-full transition-all duration-500 ${k === i ? "w-8 bg-accent" : "w-3 bg-navy-border"}`} />
            ))}
          </div>
          {i < slides.length - 1 ? (
            <Button variant="accent" size="lg" className="h-12 w-full" onClick={() => setI(i + 1)}>Continue <ArrowRight /></Button>
          ) : (
            <div className="space-y-3">
              <Button variant="accent" size="lg" className="h-12 w-full" asChild><Link to="/auth" search={{ mode: "signup" }}>Create account</Link></Button>
              <Button variant="navyOutline" size="lg" className="h-12 w-full" asChild><Link to="/auth">Sign in</Link></Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GrowthVisual() {
  const bars = [28, 40, 34, 52, 46, 64, 78];
  return (
    <div className="relative my-auto flex h-64 items-end justify-center gap-2.5 py-8 [perspective:600px]">
      <div className="flex h-full items-end gap-2.5 [transform:rotateX(18deg)]">
        {bars.map((h, k) => (
          <span key={k} className="launch-bar w-7 rounded-t-lg border border-navy-border bg-navy-border/60"
            style={{ height: `${h}%`, animationDelay: `${k * 90}ms`, ...(k === bars.length - 1 ? { background: "var(--accent)" } : {}) }} />
        ))}
      </div>
      <svg viewBox="0 0 300 120" className="pointer-events-none absolute inset-x-0 top-6 mx-auto w-72" fill="none">
        <path className="launch-line" d="M5 105 C 60 95, 80 70, 120 75 S 190 40, 230 35 S 280 10, 295 8" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}
