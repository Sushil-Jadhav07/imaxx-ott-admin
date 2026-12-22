/** One support ticket: conversation, reply or internal note, status, priority and assignee. Reading needs support.view, acting needs support.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Lock, Send } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ErrorState, Field, Notice, Segmented, Select, Skeleton, Textarea, useToast } from "@/ui";
import { api, errCode, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from "@/contracts";
import { Card, PageHead } from "@/components/ui";
import { SupportTabs } from "@/components/support/SupportTabs";
import { categoryName, PRIORITY_TONE, priorityName, STATUS_TONE, statusName, TICKET_MESSAGES } from "@/components/support/messages";

const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));
const AFTER_REPLY = [["waiting_on_user", "Waiting on the viewer"], ["in_progress", "Keep in progress"], ["resolved", "Resolved"], ["open", "Open"]];
const MODES = [{ value: "reply", label: "Reply to viewer" }, { value: "note", label: "Internal note" }];

function Message({ m, userName }) {
  const when = fmtDateTime(m.createdAt);
  if (m.author === "system") return <li className="py-1 text-center text-xs text-dim">{m.body} · {when}</li>;
  if (m.internal) {
    return (
      <li className="rounded-lg border border-dashed border-warn/50 bg-warn/10 px-3 py-2 text-sm" data-testid="internal-note">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-warn"><Lock className="size-3.5" aria-hidden />Internal note, only staff can see this</p>
        <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
        <p className="mt-1 text-xs text-dim">{m.staff?.name ?? "Staff"} · {when}</p>
      </li>
    );
  }
  const staff = m.author === "staff";
  return (
    <li className={`rounded-lg px-3 py-2 text-sm ${staff ? "ml-6 bg-amber/15 sm:ml-12" : "mr-6 bg-surface-3 sm:mr-12"}`} data-testid={staff ? "staff-reply" : "viewer-message"}>
      <p className="text-xs font-semibold text-muted">{staff ? `${m.staff?.name ?? "Staff"} · reply sent to the viewer` : userName}</p>
      <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
      <p className="mt-1 text-xs text-dim">{when}</p>
    </li>
  );
}

function Composer({ ticket, manage }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [mode, setMode] = useState("reply"); const [text, setText] = useState(""); const [after, setAfter] = useState("waiting_on_user"); const [err, setErr] = useState("");
  const refresh = () => { qc.invalidateQueries({ queryKey: ["support"] }); };
  const send = useMutation({
    mutationFn: () => api.support.reply(ticket.id, mode === "note" ? { message: text.trim(), internal: true } : { message: text.trim(), internal: false, status: after }),
    onSuccess: () => { toast(mode === "note" ? "Note added" : "Reply sent to the viewer"); setText(""); setErr(""); },
    onError: (e) => setErr(errMsg(e, TICKET_MESSAGES)),
    onSettled: refresh,
  });
  if (!manage) return <Notice tone="info">You can read this ticket but not reply. Replying needs the support.manage permission.</Notice>;
  if (ticket.status === "closed") return <Notice tone="warn">This ticket is closed, so it cannot get replies. The viewer has to open a new one.</Notice>;
  const note = mode === "note";
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { setErr(""); send.mutate(); } }} className="grid gap-3" aria-label="Reply or note">
      <Segmented label="Message type" value={mode} onChange={(v) => { setMode(v); setErr(""); }} options={MODES} />
      <Field label={note ? "Internal note" : "Reply to the viewer"} hint={note ? "Only staff can see notes. The ticket status does not change." : "The viewer gets an email and an in-app notification."}>
        {(p) => <Textarea {...p} rows={4} className={note ? "border-dashed border-warn/60 bg-warn/10" : undefined} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <div className="flex flex-wrap items-end gap-3">
        {!note && <Field label="After sending, set the status to" className="w-64">{(p) => <Select {...p} value={after} onChange={setAfter} options={options(AFTER_REPLY)} />}</Field>}
        <Button type="submit" loading={send.isPending} disabled={!text.trim()}>{note ? <Lock className="size-4" aria-hidden /> : <Send className="size-4" aria-hidden />}{note ? "Add note" : after === "resolved" ? "Reply and resolve" : "Send reply"}</Button>
      </div>
    </form>
  );
}

function Row({ label, children }) {
  return <div className="flex justify-between gap-3 text-sm"><dt className="shrink-0 text-dim">{label}</dt><dd className="min-w-0 break-words text-right">{children}</dd></div>;
}

export default function TicketDetail() {
  const { id } = useParams(); const { me, can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("support.manage");
  const q = useQuery({ queryKey: ["support", "ticket", id], queryFn: () => api.support.ticket(id) });
  // Assignee choices: the signed-in admin, plus other staff when this role may see the staff list.
  const staff = useQuery({ queryKey: ["staff", "assignees"], queryFn: () => api.staff.list({ status: "active", limit: 100 }), enabled: manage && can("staff.view") });
  const update = useMutation({
    mutationFn: (body) => api.support.update(id, body),
    onSuccess: () => toast("Ticket updated"),
    onError: (e) => toast(errMsg(e, TICKET_MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["support"] }),
  });
  const t = q.data;
  const head = <><PageHead title={t ? `#${t.number} ${t.subject}` : "Support ticket"} actions={<Link to="/support/tickets" className="inline-flex items-center gap-1.5 text-sm text-amber-ink hover:underline"><ArrowLeft className="size-4" aria-hidden />All tickets</Link>} /><SupportTabs /></>;
  if (q.isPending) return <>{head}<Skeleton className="h-72" /></>;
  if (q.isError) return <>{head}<ErrorState title={errCode(q.error) === "TICKET_NOT_FOUND" ? "Ticket not found" : undefined} message={errMsg(q.error, TICKET_MESSAGES)} onRetry={() => q.refetch()} /></>;

  const people = new Map([[me.id, { id: me.id, name: `${me.name} (you)` }], ...(staff.data?.items ?? []).filter((s) => s.id !== me.id).map((s) => [s.id, { id: s.id, name: s.name || s.email }])]);
  if (t.assignedTo && !people.has(t.assignedTo.id)) people.set(t.assignedTo.id, { id: t.assignedTo.id, name: t.assignedTo.name || t.assignedTo.email });
  const assignees = [{ value: "", label: "Unassigned" }, ...[...people.values()].map((p) => ({ value: p.id, label: p.name }))];
  const control = (label, value, choices, field) => <Field label={label}>{(p) => <Select {...p} value={value ?? ""} disabled={!manage || update.isPending} onChange={(v) => update.mutate({ [field]: field === "assignedTo" ? v || null : v })} options={choices} />}</Field>;
  const u = t.user ?? {}, d = t.device ?? {};
  const messages = t.messages ?? [];
  return (
    <>
      {head}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-4">
          <Card title="Conversation" actions={<span className="flex flex-wrap gap-1"><Badge tone={STATUS_TONE[t.status]}>{statusName[t.status] ?? t.status}</Badge><Badge tone={PRIORITY_TONE[t.priority]}>{priorityName[t.priority] ?? t.priority}</Badge></span>}>
            {messages.length ? <ol className="grid gap-2" aria-label="Messages">{messages.map((m) => <Message key={m.id} m={m} userName={u.name || u.email || "Viewer"} />)}</ol> : <p className="text-sm text-muted">No messages yet.</p>}
          </Card>
          <Card title="Answer"><Composer key={t.status === "closed" ? "closed" : "open"} ticket={t} manage={manage} /></Card>
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <Card title="Handling">
            <div className="grid gap-3">
              {control("Status", t.status, options(TICKET_STATUSES), "status")}
              {control("Priority", t.priority, options(TICKET_PRIORITIES), "priority")}
              {control("Category", t.category, options(TICKET_CATEGORIES), "category")}
              {control("Assigned to", t.assignedTo?.id, assignees, "assignedTo")}
              {!manage && <p className="text-xs text-dim">Changing these needs the support.manage permission.</p>}
            </div>
          </Card>
          <Card title="Viewer">
            <dl className="grid gap-1.5">
              <Row label="Name">{u.name || "–"}</Row>
              <Row label="Email">{u.email || "–"}</Row>
              {u.phone && <Row label="Phone">{u.phone}</Row>}
              {u.status && <Row label="Account">{u.status}</Row>}
              {typeof u.otherTickets === "number" && <Row label="Other tickets">{u.id ? <Link className="text-amber-ink hover:underline" to={`/support/tickets?userId=${u.id}`}>{u.otherTickets}</Link> : u.otherTickets}</Row>}
            </dl>
            {u.id && can("users.view") && <Link to={`/users/${u.id}`} className="mt-3 inline-block text-sm text-amber-ink hover:underline">Open the user</Link>}
          </Card>
          <Card title="Details">
            <dl className="grid gap-1.5">
              <Row label="Category">{categoryName[t.category] ?? t.category}</Row>
              {(d.platform || t.platform) && <Row label="Platform">{d.platform ?? t.platform}</Row>}
              {(d.appVersion ?? d.version) && <Row label="App version">{d.appVersion ?? d.version}</Row>}
              {(d.deviceName ?? d.name) && <Row label="Device">{d.deviceName ?? d.name}</Row>}
              {t.title && <Row label="Title">{can("content.view") && t.title.id ? <Link className="text-amber-ink hover:underline" to={`/content/${t.title.id}`}>{t.title.title}</Link> : t.title.title}</Row>}
              {t.paymentId && <Row label="Payment">{can("transactions.view") ? <Link className="text-amber-ink hover:underline" to={`/transactions/${t.paymentId}`}>Open the payment</Link> : "Linked"}</Row>}
              <Row label="Opened">{fmtDateTime(t.createdAt)}</Row>
              {t.firstResponseAt && <Row label="First reply">{fmtDateTime(t.firstResponseAt)}</Row>}
              {t.resolvedAt && <Row label="Resolved">{fmtDateTime(t.resolvedAt)}</Row>}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
