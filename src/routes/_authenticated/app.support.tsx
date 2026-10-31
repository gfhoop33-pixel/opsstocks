import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageTitle, Panel, Empty } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/brand";
import { fmtDate, errMsg } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/support")({ component: Support });

function Support() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const tickets = useQuery({
    queryKey: ["my-tickets", user.id],
    queryFn: async () => (await supabase.from("support_tickets").select("*").eq("user_id", user.id).order("created_at", { ascending: false })).data ?? [],
  });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 3 || message.trim().length < 5) { toast.error("Add a subject and message"); return; }
    const { error } = await supabase.from("support_tickets").insert({ user_id: user.id, subject: subject.trim().slice(0, 150), message: message.trim().slice(0, 4000) });
    if (error) { toast.error(errMsg(error)); return; }
    toast.success("Ticket created");
    setSubject(""); setMessage("");
    qc.invalidateQueries({ queryKey: ["my-tickets"] });
  }
  return (
    <>
      <PageTitle title="Support" sub="Our team will never ask for your password or private keys." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="New ticket">
          <form onSubmit={submit} className="space-y-4 p-5">
            <div className="space-y-1.5"><Label>Subject</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} /></div>
            <div className="space-y-1.5"><Label>Message</Label><Textarea rows={6} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} /></div>
            <Button>Send</Button>
          </form>
        </Panel>
        <Panel title="Your tickets">
          {!tickets.data?.length ? <Empty>No tickets yet.</Empty> : tickets.data.map((t) => (
            <div key={t.id} className="border-b px-5 py-3 text-sm last:border-0">
              <div className="flex items-center justify-between"><p className="font-medium">{t.subject}</p><StatusBadge status={t.status} /></div>
              <p className="mt-1 text-muted-foreground">{t.message}</p>
              {t.staff_reply && <p className="mt-2 rounded bg-secondary p-2">{t.staff_reply}</p>}
              <p className="mt-1 text-[11px] text-muted-foreground">{fmtDate(t.created_at)}</p>
            </div>
          ))}
        </Panel>
      </div>
    </>
  );
}
