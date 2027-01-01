/** Push and in-app notifications to viewers (/admin/notifications). Needs notifications.send. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Segmented, Select, Skeleton, Switch, Textarea, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { AD_PLATFORMS, NOTIFICATION_CATEGORIES, NOTIFICATION_STATUSES } from "@/contracts";
import { APP_SCREENS, audienceBody, audienceProblem, AUDIENCE_TYPES, audienceText, blankNotification, channelsOf, LINK_TYPES, linkHelp, notificationBody, notificationErrors, notificationList } from "@/lib/notifyForm";
import { Card, PageHead } from "@/components/ui";
import { asList, PAGE_SIZE, Pager, QueryState } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { useFormErrors } from "@/components/useFormErrors";
import { SupportTabs } from "@/components/support/SupportTabs";
import { NOTIFICATION_MESSAGES } from "@/components/support/messages";

const FIELDS = ["title", "body", "imageUrl", "linkValue", "deepLink", "category", "audience", "channels", "scheduledAt"];
const STATUS_TONE = { scheduled: "info", sending: "warn", sent: "ok", failed: "bad", cancelled: "neutral" };
const statusName = Object.fromEntries(NOTIFICATION_STATUSES);
const categoryName = Object.fromEntries(NOTIFICATION_CATEGORIES);
const SCHEDULER_NOTE = "A scheduled notification is sent by a server job that runs every 5 minutes. Until that job is set up, it goes out when someone opens this page after its time.";
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

function Choices({ label, error, items, chosen, onChange }) {
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return (
    <fieldset className="grid gap-1.5">
      <legend className="text-[13px] font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map(([id, name]) => (
          <label key={id} className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ${chosen.includes(id) ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text"}`}>
            <input type="checkbox" className="sr-only" checked={chosen.includes(id)} onChange={() => toggle(id)} />{name}
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </fieldset>
  );
}

function Compose() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(blankNotification); const [confirm, setConfirm] = useState(false);
  const form = useFormErrors({ fields: FIELDS, messages: NOTIFICATION_MESSAGES });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const seePlans = can("plans.manage");
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => asList(await api.plans.list()), enabled: seePlans && v.audienceType === "plan" });
  const audience = audienceBody(v), ready = !audienceProblem(v);
  const preview = useQuery({ queryKey: ["notifications", "preview", audience, v.category], queryFn: () => api.notifications.preview({ audience, category: v.category }), enabled: ready });
  const send = useMutation({
    mutationFn: (body) => api.notifications.send(body),
    onSuccess: (n) => { qc.invalidateQueries({ queryKey: ["notifications"] }); toast(n?.status === "scheduled" ? "Scheduled" : "Sent"); setV(blankNotification()); form.clear(); },
  });
  const p = preview.data;
  const later = v.when === "later";
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(notificationErrors(v))) setConfirm(true); };
  const text = (k, label, props = {}, hint) => <Field label={label} hint={hint} error={form.errors[k]}>{(f) => <Input {...f} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;
  const num = (x) => Number(x ?? 0);
  const reach = p ? `${num(p.users).toLocaleString("en-IN")} ${num(p.users) === 1 ? "user" : "users"}${v.push ? ` · ${num(p.pushDevices).toLocaleString("en-IN")} push ${num(p.pushDevices) === 1 ? "device" : "devices"}` : ""}` : null;
  const channels = channelsOf(v).map((c) => (c === "push" ? "push" : "the in-app inbox")).join(" and ");
  return (
    <Card title="New notification">
      {p?.pushConfigured === false && <Notice tone="warn" title="Push is not connected" className="mb-4">The server has no Firebase connection, so push would be skipped and notifications reach the in-app inbox only. Run the check in Settings › Integrations › Push notifications (Firebase).</Notice>}
      <form onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        {text("title", "Title", { maxLength: 100 })}
        <Field label="Message" hint={`${v.body.length}/500`} error={form.errors.body}>{(f) => <Textarea {...f} rows={3} maxLength={500} value={v.body} onChange={(e) => set("body")(e.target.value)} />}</Field>
        <ImageField label="Image (optional)" kind="banner" value={v.imageUrl} onChange={set("imageUrl")} />
        {form.errors.imageUrl && <p role="alert" className="-mt-2 text-xs text-bad">{form.errors.imageUrl}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tapping it opens" error={form.errors.deepLink}>{(f) => <Select {...f} value={v.linkType} onChange={(x) => setV((s) => ({ ...s, linkType: x, linkValue: "" }))} options={options(LINK_TYPES)} />}</Field>
          {v.linkType === "screen"
            ? <Field label="Which screen" error={form.errors.linkValue}>{(f) => <Select {...f} value={v.linkValue} onChange={set("linkValue")} options={[{ value: "", label: "Choose a screen" }, ...options(APP_SCREENS)]} />}</Field>
            : v.linkType && text("linkValue", "Where to", {}, linkHelp(v.linkType))}
          <Field label="Kind of message" hint="Viewers who turned off offers or new releases are skipped for those kinds.">{(f) => <Select {...f} value={v.category} onChange={set("category")} options={options(NOTIFICATION_CATEGORIES)} />}</Field>
        </div>
        <div className="grid gap-3">
          <Field label="Who gets it" error={form.errors.audience}>
            {(f) => <Select {...f} value={v.audienceType} onChange={(x) => setV((s) => ({ ...s, audienceType: x }))} options={AUDIENCE_TYPES.map(([value, label]) => ({ value, label: value === "plan" && !seePlans ? `${label} (needs plans access)` : label, disabled: value === "plan" && !seePlans }))} />}
          </Field>
          {v.audienceType === "plan" && (plans.isPending ? <Skeleton className="h-9" /> : plans.isError ? <p role="alert" className="text-sm text-bad">{errMsg(plans.error)}</p> : <Choices label="Plans" items={(plans.data ?? []).map((x) => [x.id, x.name])} chosen={v.planIds} onChange={set("planIds")} />)}
          {v.audienceType === "platform" && <Choices label="Platforms" items={AD_PLATFORMS} chosen={v.platforms} onChange={set("platforms")} />}
          {v.audienceType === "users" && <Field label="User ids" hint="One per line or separated by commas, up to 1000. The id is in a user's address in this panel.">{(f) => <Textarea {...f} rows={3} value={v.userIds} onChange={(e) => set("userIds")(e.target.value)} />}</Field>}
          <p className="text-sm text-muted" aria-live="polite">{!ready ? audienceProblem(v) : preview.isPending ? "Counting who would get it…" : preview.isError ? `Could not count the audience: ${errMsg(preview.error)}` : `This will reach ${reach}.`}</p>
          {ready && p && v.push && p.pushConfigured !== false && num(p.pushDevices) === 0 && <p className="text-xs text-dim">0 push devices: no app has sent its device id for these users yet, or they turned push off. The inbox still works.</p>}
        </div>
        <div className="grid gap-2">
          <p className="text-[13px] font-medium text-muted">Channels</p>
          <Switch label="Push notification" description={p?.pushConfigured === false ? "Not connected: nothing is pushed until Firebase is connected" : "Phones, TVs and the website, once each app supports push"} checked={v.push} onChange={set("push")} />
          <Switch label="In-app inbox" description="The bell inside the apps" checked={v.inbox} onChange={set("inbox")} />
          <Switch label="WhatsApp" description="Not available in this release" checked={false} disabled onChange={() => {}} />
          {form.errors.channels && <p role="alert" className="text-xs text-bad">{form.errors.channels}</p>}
        </div>
        <div className="grid gap-2">
          <Segmented label="When to send" value={v.when} onChange={set("when")} options={[{ value: "now", label: "Send now" }, { value: "later", label: "Schedule" }]} className="justify-self-start" />
          {later && <>{text("scheduledAt", "Send at", { type: "datetime-local" }, "India time")}<Notice tone="info">{SCHEDULER_NOTE}</Notice></>}
        </div>
        <div><Button type="submit"><Send className="size-4" aria-hidden />{later ? "Schedule" : "Send…"}</Button></div>
      </form>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={later ? "Schedule this notification?" : "Send this notification now?"} confirmLabel={later ? "Schedule" : "Send now"}
        description={`"${v.title.trim()}" will go to ${p ? reach : "the chosen audience"} by ${channels}${later ? `, at ${fmtDateTime(`${v.scheduledAt}:00+05:30`)}. You can cancel it until it is sent.` : ". It cannot be undone."}`}
        onConfirm={async () => { try { await send.mutateAsync(notificationBody(v)); } catch (e) { throw new Error(errMsg(e, NOTIFICATION_MESSAGES), { cause: e }); } }} />
    </Card>
  );
}

const Stats = ({ stats }) => {
  if (!stats) return null;
  const n = (x) => (typeof x === "number" ? x.toLocaleString("en-IN") : "–");
  return <p className="text-xs text-muted">Audience {n(stats.audience)} · Inbox {n(stats.inbox)} · Push sent {n(stats.pushSent)}, failed {n(stats.pushFailed)}, skipped {n(stats.pushSkipped)}</p>;
};

function Detail({ id, onClose }) {
  const q = useQuery({ queryKey: ["notifications", "detail", id], queryFn: () => api.notifications.get(id) });
  const n = q.data;
  return (
    <Dialog open onClose={onClose} title={n?.title ?? "Notification"} className="w-[min(36rem,calc(100vw-2rem))]">
      <QueryState query={q}>
        {n && (
          <div className="grid gap-3 text-sm">
            <p className="flex flex-wrap gap-1.5"><Badge tone={STATUS_TONE[n.status]}>{statusName[n.status] ?? n.status}</Badge><Badge>{categoryName[n.category] ?? n.category}</Badge></p>
            <p className="whitespace-pre-wrap">{n.body}</p>
            {n.imageUrl && <img src={n.imageUrl} alt="" className="max-h-40 rounded-lg object-contain" />}
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
              <dt className="text-dim">Audience</dt><dd>{audienceText(n.audience)}</dd>
              <dt className="text-dim">Channels</dt><dd>{(n.channels ?? []).map((c) => (c === "push" ? "Push" : "In-app inbox")).join(", ")}</dd>
              {n.deepLink && <><dt className="text-dim">Opens</dt><dd className="break-all">{n.deepLink.type}: {n.deepLink.value}</dd></>}
              {n.scheduledAt && <><dt className="text-dim">Scheduled for</dt><dd>{fmtDateTime(n.scheduledAt)}</dd></>}
              {n.sentAt && <><dt className="text-dim">Sent</dt><dd>{fmtDateTime(n.sentAt)}</dd></>}
              <dt className="text-dim">Created by</dt><dd>{n.createdBy?.name || n.createdBy?.email || "–"} · {fmtDateTime(n.createdAt)}</dd>
            </dl>
            {n.stats && (
              <div className="rounded-lg border border-line p-3">
                <p className="mb-1 font-semibold">Delivery</p>
                <Stats stats={n.stats} />
                {n.stats.pushNote && <p className="mt-1 text-xs text-dim">{n.stats.pushNote}</p>}
                <p className="mt-2 text-xs text-dim">Push sent means Firebase accepted it for that many devices, not that people saw it. Failed is usually an uninstalled app or an old device id. Skipped means the server had no Firebase connection.</p>
              </div>
            )}
            {n.error && <Notice tone="bad" title="It failed">{n.error}</Notice>}
          </div>
        )}
      </QueryState>
    </Dialog>
  );
}

function History() {
  const qc = useQueryClient(); const { toast } = useToast();
  const [status, setStatus] = useState(""); const [page, setPage] = useState(1); const [open, setOpen] = useState(null); const [cancel, setCancel] = useState(null);
  // Reading the history also sends any scheduled notification that is due.
  const q = useQuery({
    queryKey: ["notifications", "history", status, page],
    queryFn: async () => notificationList(await api.notifications.list({ status, page: page > 1 ? page : undefined, limit: PAGE_SIZE })),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.data?.items.some((n) => n.status === "sending") ? 4000 : false),
  });
  const items = q.data?.items ?? [];
  return (
    <Card title="History" actions={<Select variant="compact" aria-label="Show" className="w-40" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "", label: "All" }, ...options(NOTIFICATION_STATUSES)]} />}>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: status ? "None with that status" : "Nothing sent yet", text: status ? "Show all to see the rest." : "Notifications you send or schedule appear here." }}>
        <ul className="grid gap-3">
          {items.map((n) => (
            <li key={n.id} className="rounded-xl border border-line p-3 text-sm" data-testid="notification">
              <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{n.title}</p><Badge tone={STATUS_TONE[n.status]}>{statusName[n.status] ?? n.status}</Badge><Badge>{categoryName[n.category] ?? n.category}</Badge></div>
              <p className="mt-1 line-clamp-2 text-muted">{n.body}</p>
              <p className="mt-1 text-xs text-dim">{audienceText(n.audience)} · {(n.channels ?? []).map((c) => (c === "push" ? "push" : "inbox")).join(" + ")} · {n.status === "scheduled" ? `for ${fmtDateTime(n.scheduledAt)}` : fmtDateTime(n.sentAt ?? n.createdAt)}</p>
              <Stats stats={n.stats} />
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setOpen(n.id)}>Details</Button>
                {n.status === "scheduled" && <Button size="sm" variant="danger" onClick={() => setCancel(n)}>Cancel</Button>}
              </div>
            </li>
          ))}
        </ul>
        {items.some((n) => n.status === "scheduled") && <Notice tone="info" className="mt-3">{SCHEDULER_NOTE}</Notice>}
        {q.data?.total !== undefined && <Pager page={page} limit={q.data.limit ?? PAGE_SIZE} total={q.data.total} onPage={setPage} />}
      </QueryState>
      {open && <Detail id={open} onClose={() => setOpen(null)} />}
      <ConfirmDialog open={!!cancel} onClose={() => setCancel(null)} title="Cancel this scheduled notification?" description={cancel ? `"${cancel.title}" will not be sent.` : ""} confirmLabel="Cancel it" danger
        onConfirm={async () => {
          try { await api.notifications.cancel(cancel.id); } catch (e) { qc.invalidateQueries({ queryKey: ["notifications"] }); throw new Error(errMsg(e, NOTIFICATION_MESSAGES), { cause: e }); }
          qc.invalidateQueries({ queryKey: ["notifications"] }); toast("Cancelled");
        }} />
    </Card>
  );
}

export default function Notifications() {
  return (
    <>
      <PageHead title="Notifications" sub="Send a message to viewers' phones, TVs and in-app inbox." />
      <SupportTabs />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2">
        <Compose />
        <History />
      </div>
    </>
  );
}
