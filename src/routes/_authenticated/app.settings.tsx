import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/brand";
import { errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/settings")({ component: Settings });

const schema = z.object({
  full_name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  country: z.string().trim().min(2).max(60),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth required"),
  address: z.string().trim().min(5).max(250),
  id_document_type: z.string().trim().min(2).max(40),
  id_document_number: z.string().trim().min(3).max(40),
});
type Form = z.infer<typeof schema>;
const fields: [keyof Form, string, string?][] = [
  ["full_name", "Full legal name"], ["phone", "Phone"], ["country", "Country of residence"], ["date_of_birth", "Date of birth", "date"],
  ["address", "Residential address"], ["id_document_type", "ID document type (passport, national ID…)"], ["id_document_number", "ID document number"],
];

function Settings() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user.id).single()).data,
  });
  const [form, setForm] = useState<Form>({ full_name: "", phone: "", country: "", date_of_birth: "", address: "", id_document_type: "", id_document_number: "" });
  useEffect(() => {
    const p = profile.data;
    if (p) setForm({ full_name: p.full_name ?? "", phone: p.phone ?? "", country: p.country ?? "", date_of_birth: p.date_of_birth ?? "", address: p.address ?? "", id_document_type: p.id_document_type ?? "", id_document_number: p.id_document_number ?? "" });
  }, [profile.data]);
  const locked = profile.data?.kyc_status === "pending" || profile.data?.kyc_status === "approved";

  async function save(submitKyc: boolean) {
    const v = schema.safeParse(form);
    if (!v.success) { toast.error(String(v.error.issues[0]?.path[0]) + ": " + v.error.issues[0]?.message); return; }
    const { error } = await supabase.from("profiles").update({ ...v.data, phone: v.data.phone || null }).eq("id", user.id);
    if (error) { toast.error(errMsg(error)); return; }
    if (submitKyc) {
      const r = await supabase.rpc("submit_kyc");
      if (r.error) { toast.error(errMsg(r.error)); return; }
      toast.success("Verification submitted for review");
    } else toast.success("Profile saved");
    qc.invalidateQueries({ queryKey: ["profile"] });
  }

  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10) { toast.error("Use at least 10 characters"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw, current_password: cur } as { password: string });
    if (error) { toast.error(error.message); return; }
    toast.success("Password changed");
    setCur(""); setPw("");
  }

  async function signOutAll() {
    await supabase.auth.signOut({ scope: "global" });
  }

  return (
    <>
      <PageTitle title="Profile & security" />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Panel title="Identity verification" action={profile.data && <StatusBadge status={profile.data.kyc_status} />}>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {fields.map(([k, label, type]) => (
              <div key={k} className={`space-y-1.5 ${k === "address" ? "sm:col-span-2" : ""}`}>
                <Label>{label}</Label>
                <Input type={type ?? "text"} value={form[k] ?? ""} disabled={locked} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
              </div>
            ))}
            {profile.data?.kyc_note && <p className="text-sm text-muted-foreground sm:col-span-2">Reviewer note: {profile.data.kyc_note}</p>}
            {!locked && (
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button variant="outline" onClick={() => save(false)}>Save</Button>
                <Button onClick={() => save(true)}>Submit for verification</Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground sm:col-span-2">Document image upload will be enabled with our identity verification provider. Your details are visible only to you and authorized compliance staff.</p>
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel title="Change password">
            <form onSubmit={changePw} className="space-y-3 p-5">
              <div className="space-y-1.5"><Label>Current password</Label><Input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></div>
              <div className="space-y-1.5"><Label>New password</Label><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
              <Button className="w-full">Update password</Button>
            </form>
          </Panel>
          <Panel title="Sessions">
            <div className="p-5">
              <p className="text-sm text-muted-foreground">Signed in as {user.email}</p>
              <Button variant="outline" className="mt-3 w-full" onClick={signOutAll}>Sign out of all devices</Button>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
