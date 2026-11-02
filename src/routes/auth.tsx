import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hero-grid hidden flex-col justify-between p-10 md:flex">
        <Logo onNavy />
        <div>
          <h2 className="max-w-md text-4xl font-semibold leading-tight text-navy-foreground">Disciplined investing, from deposit to execution.</h2>
          <p className="mt-4 max-w-sm text-sm text-navy-muted">Your balances are derived from an immutable double-entry ledger, verified by our finance team.</p>
        </div>
        <p className="text-xs text-navy-muted">Investing involves risk.</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="md:hidden"><Logo /></div>
          <h1 className="mt-8 text-2xl font-semibold md:mt-0">
            {mode === "signup" ? "Open your account" : mode === "forgot" ? "Reset password" : "Welcome back"}
          </h1>
          {sent ? (
            <p className="card-surface mt-6 p-4 text-sm">{sent}</p>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5"><Label>Full legal name</Label><Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={100} /></div>
              )}
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
              {mode !== "forgot" && (
                <div className="space-y-1.5"><Label>Password</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required /></div>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
              </Button>
              {mode !== "forgot" && (
                <>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
                  <Button type="button" variant="outline" className="w-full" onClick={google}>Continue with Google</Button>
                </>
              )}
            </form>
          )}
          <div className="mt-6 space-y-2 text-sm text-muted-foreground">
            {mode === "signin" && (
              <>
                <button className="block hover:text-foreground" onClick={() => setMode("forgot")}>Forgot password?</button>
                <button className="block hover:text-foreground" onClick={() => { setMode("signup"); setSent(null); }}>New to Ops Stock? <span className="text-accent-ink">Open an account</span></button>
              </>
            )}
            {mode !== "signin" && (
              <button className="block hover:text-foreground" onClick={() => { setMode("signin"); setSent(null); }}>Already have an account? <span className="text-accent-ink">Sign in</span></button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
