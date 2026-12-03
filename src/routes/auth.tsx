import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/brand";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } => (s["mode"] === "signup" ? { mode: "signup" } : {}),
  head: () => ({
    meta: [
      { title: "Sign in — Ops Stock" },
      { name: "description", content: "Sign in or open an Ops Stock account." },
      { property: "og:title", content: "Sign in — Ops Stock" },
      { property: "og:description", content: "Access your Ops Stock account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(10, "Use at least 10 characters").max(72),
  fullName: z.string().trim().max(100).optional(),
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(search.mode === "signup" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/app", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === "SIGNED_IN" && s) navigate({ to: "/app", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const v = z.string().email().safeParse(email.trim());
        if (!v.success) throw new Error("Enter a valid email");
        const { error } = await supabase.auth.resetPasswordForEmail(v.data, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent("If an account exists, a reset link is on its way.");
        return;
      }
      const v = schema.safeParse({ email, password, fullName: fullName || undefined });
      if (!v.success) throw new Error(v.error.issues[0]?.message);
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: v.data.email,
          password: v.data.password,
          options: { emailRedirectTo: window.location.origin + "/app", data: { full_name: v.data.fullName } },
        });
        if (error) throw error;
        setSent("Check your inbox to confirm your email, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: v.data.email, password: v.data.password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to continue");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Google sign-in failed");
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <section className="relative flex min-h-[250px] flex-col justify-between overflow-hidden bg-navy px-6 py-6 md:min-h-[290px] md:px-10 md:py-8 lg:min-h-screen lg:px-12 lg:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-navy-border" />
        <div className="relative z-10 flex items-center justify-between">
          <Logo onNavy />
          <span className="eyebrow hidden text-navy-muted sm:block">Invest with clarity</span>
        </div>
        <div className="relative z-10 mt-12 max-w-xl motion-enter lg:mt-0">
          <p className="eyebrow text-accent">A more considered approach</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight text-navy-foreground sm:text-4xl lg:text-5xl">Confidence in every step.</h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-navy-muted md:text-base">Follow your funding, account activity and investments with a clear view of what happens next.</p>
        </div>
        <div className="relative z-10 mt-8 hidden items-center gap-5 border-t border-navy-border pt-5 text-xs text-navy-muted sm:flex lg:mt-0">
          <span>Digital assets</span><span aria-hidden="true" className="h-1 w-1 rounded-full bg-accent" /><span>Equities</span><span aria-hidden="true" className="h-1 w-1 rounded-full bg-accent" /><span>Retirement savings</span>
        </div>
        <p className="relative z-10 mt-8 hidden text-xs text-navy-muted lg:block">Investing involves risk, including loss of principal.</p>
      </section>
      <section className="flex min-w-0 items-center justify-center px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
        <div className="motion-enter mx-auto w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex text-sm text-muted-foreground transition-colors hover:text-foreground">← Back to Ops Stock</Link>
          <p className="eyebrow text-accent-ink">Account access</p>
          <h1 className="mt-3 text-3xl font-semibold">
            {mode === "signup" ? "Open your account" : mode === "forgot" ? "Reset password" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {mode === "signup" ? "Create your account to begin exploring the platform." : mode === "forgot" ? "Enter the email address linked to your account." : "Sign in to continue to your Ops Stock account."}
          </p>
          {sent ? (
            <p role="status" className="mt-7 rounded-lg border bg-card p-4 text-sm leading-6">{sent}</p>
          ) : (
            <form onSubmit={submit} className="mt-7 space-y-5">
              {mode === "signup" && (
                <div className="space-y-2"><Label htmlFor="full-name">Full legal name</Label><Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} autoComplete="name" /></div>
              )}
              <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
              {mode !== "forgot" && (
                <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required /></div>
              )}
              <Button type="submit" className="min-h-12 w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
              </Button>
              {mode !== "forgot" && (
                <>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /><span>or continue with</span><span className="h-px flex-1 bg-border" /></div>
                  <Button type="button" variant="outline" className="min-h-12 w-full" onClick={google}>Google</Button>
                </>
              )}
            </form>
          )}
          <div className="mt-6 flex flex-col items-start gap-3 text-sm text-muted-foreground">
            {mode === "signin" && (
              <>
                <Button type="button" variant="link" className="h-auto p-0 text-sm text-muted-foreground" onClick={() => setMode("forgot")}>Forgot password?</Button>
                <p>New to Ops Stock? <Button type="button" variant="link" className="h-auto p-0 text-sm text-accent-ink" onClick={() => { setMode("signup"); setSent(null); }}>Create an account</Button></p>
              </>
            )}
            {mode !== "signin" && (
              <p>Already have an account? <Button type="button" variant="link" className="h-auto p-0 text-sm text-accent-ink" onClick={() => { setMode("signin"); setSent(null); }}>Sign in</Button></p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
