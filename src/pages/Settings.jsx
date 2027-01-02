/** App settings and the status of the services behind the apps (/admin/settings). Reading needs settings.view or settings.manage, changing needs settings.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HeartPulse, Pencil } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Skeleton, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { AD_PLATFORMS } from "@/contracts";
import { contactChanges, contactErrors, contactForm, LEGAL_LINKS, legalChanges, legalErrors, legalForm, maintenanceChanges, maintenanceErrors, maintenanceForm, settingOf, turnsOn, versionBody, versionErrors, versionForm } from "@/lib/settingsForm";
import { Card, PageHead, Tabs } from "@/components/ui";
import { asList, QueryState, useFilters } from "@/components/list";
import { PagesPanel } from "@/components/pages/PagesPanel";
import { AvatarsPanel } from "@/components/avatars/AvatarsPanel";
import { useFormErrors } from "@/components/useFormErrors";

const KEY = ["settings"];
const MESSAGES = { PERMISSION_DENIED: "Your role can read settings but not change them." };
const platformName = Object.fromEntries(AD_PLATFORMS);
const lastChange = (s) => (s?.updatedAt ? `Last changed ${fmtDateTime(s.updatedAt)}${s.updatedBy ? ` by ${s.updatedBy.name || s.updatedBy.email}` : ""}` : "Not changed yet");

/** Saves one setting and puts the answer (the updated setting) into the list. */
function useSaveSetting(key) {
  const qc = useQueryClient(); const { toast } = useToast();
  return useMutation({
    mutationFn: (body) => api.settings.save(key, body),
    onSuccess: (data) => {
      if (data?.key) qc.setQueryData(KEY, (list) => (Array.isArray(list) ? list.map((s) => (s.key === data.key ? data : s)) : list));
      qc.invalidateQueries({ queryKey: KEY });
      toast("Saved");
    },
  });
}

function SettingCard({ title, description, setting, children, className }) {
  return (
    <Card title={title} className={className}>
      {description && <p className="mb-4 text-sm text-muted">{description}</p>}
      {children}
      <p className="mt-4 text-xs text-dim">{lastChange(setting)}</p>
    </Card>
  );
}

/** A text field wired to a form state object. */
function TextField({ name, label, hint, form, v, setV, disabled, ...props }) {
  return <Field label={label} hint={hint} error={form.errors[name]}>{(p) => <Input {...p} disabled={disabled} {...props} value={v[name]} onChange={(e) => setV((s) => ({ ...s, [name]: e.target.value }))} />}</Field>;
}

function Maintenance({ setting, manage }) {
  const saved = setting?.value ?? {};
  const [v, setV] = useState(() => maintenanceForm(saved)); const [confirm, setConfirm] = useState(false);
  const form = useFormErrors({ fields: ["enabled", "message", "endsAt"], messages: MESSAGES });
  const save = useSaveSetting("maintenance");
  const changes = maintenanceChanges(saved, v);
  const submit = (e) => {
    e.preventDefault(); form.clear();
    if (!form.check(maintenanceErrors(v))) return;
    if (turnsOn(saved, v)) setConfirm(true); else save.mutate(changes, { onError: form.fromServer });
  };
  return (
    <SettingCard title="Maintenance mode" description="While it is on, the Viewer apps show the message below and cannot be used. The admin panel, payments and video playback keep working." setting={setting}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <Switch label="Maintenance mode" description={v.enabled ? "On: viewers are blocked." : "Off: the apps work normally."} checked={v.enabled} disabled={!manage} onChange={(on) => setV((s) => ({ ...s, enabled: on }))} />
        <Field label="Message viewers see" error={form.errors.message}>{(p) => <Textarea {...p} disabled={!manage} value={v.message} onChange={(e) => setV((s) => ({ ...s, message: e.target.value }))} />}</Field>
        <Field label="Expected back (optional)" hint="India time. Leave empty when there is no set end." error={form.errors.endsAt}>{(p) => <Input {...p} type="datetime-local" disabled={!manage} value={v.endsAt} onChange={(e) => setV((s) => ({ ...s, endsAt: e.target.value }))} />}</Field>
        {manage && <div><Button type="submit" loading={save.isPending} disabled={!Object.keys(changes).length}>Save</Button></div>}
      </form>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Turn on maintenance mode?" confirmLabel="Turn on maintenance" danger
        description="Every Viewer app request will be refused and viewers will see this message until you turn it off. The admin panel keeps working."
        onConfirm={async () => { try { await save.mutateAsync(changes); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } }}>
        <p className="whitespace-pre-wrap rounded-lg bg-surface-2 p-3 text-sm">{v.message.trim()}</p>
      </ConfirmDialog>
    </SettingCard>
  );
}

/** Only the fields that changed are sent; an emptied field is sent as null to clear it. */
function PartialForm({ setting, manage, settingKey, title, description, toForm, changesOf, errorsOf, fieldsOf }) {
  const saved = setting?.value ?? {};
  const [v, setV] = useState(() => toForm(saved));
  const form = useFormErrors({ fields: Object.keys(toForm({})), messages: MESSAGES });
  const save = useSaveSetting(settingKey);
  const field = (k, label, props, hint) => <TextField name={k} label={label} hint={hint} form={form} v={v} setV={setV} disabled={!manage} {...props} />;
  const changes = changesOf(saved, v);
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(errorsOf(v))) save.mutate(changes, { onError: form.fromServer }); };
  return (
    <SettingCard title={title} description={description} setting={setting}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        {fieldsOf(field)}
        {manage && <div><Button type="submit" loading={save.isPending} disabled={!Object.keys(changes).length}>Save</Button></div>}
      </form>
    </SettingCard>
  );
}

function VersionDialog({ platform, entry, onClose }) {
  const [v, setV] = useState(() => versionForm(entry));
  const form = useFormErrors({ fields: ["min", "latest", "storeUrl"], messages: MESSAGES });
  const save = useSaveSetting("appVersions");
  const field = (k, label, props, hint) => <TextField name={k} label={label} hint={hint} form={form} v={v} setV={setV} {...props} />;
  const submit = (e) => {
    e.preventDefault(); form.clear();
    // The backend replaces this platform's whole entry and leaves the other platforms alone.
    if (form.check(versionErrors(v))) save.mutate({ [platform]: versionBody(v) }, { onSuccess: onClose, onError: form.fromServer });
  };
  return (
    <Dialog open onClose={onClose} title={`${platformName[platform] ?? platform} versions`} description="Apps older than the minimum must update before they can be used. The latest version only prompts an optional update."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="version-form" loading={save.isPending}>Save</Button></>}>
      <form id="version-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("min", "Minimum version", { autoFocus: true, placeholder: "1.2.0" }, "Older apps are blocked")}
          {field("latest", "Latest version", { placeholder: "1.3.0" }, "Older apps are offered an update")}
        </div>
        {field("storeUrl", "Store link", { placeholder: "https://…" }, "Where the update button goes")}
      </form>
    </Dialog>
  );
}

function AppVersions({ setting, manage }) {
  const saved = setting?.value ?? {};
  const [edit, setEdit] = useState(null);
  const platforms = [...AD_PLATFORMS.map(([k]) => k), ...Object.keys(saved).filter((k) => !platformName[k])];
  return (
    <SettingCard title="App versions" description="The oldest version each platform may still use, and the newest one on the store." setting={setting} className="lg:col-span-2">
      <Table caption="Minimum and latest app version per platform" tableClassName="min-w-[40rem]">
        <THead><Th>Platform</Th><Th>Minimum</Th><Th>Latest</Th><Th>Store link</Th>{manage && <Th><span className="sr-only">Actions</span></Th>}</THead>
        <tbody>
          {platforms.map((p) => {
            const e = saved[p];
            return (
              <Tr key={p}>
                <Td className="font-medium">{platformName[p] ?? p}</Td>
                <Td className="tabular-nums">{e?.min ?? <span className="text-dim">Not set</span>}</Td>
                <Td className="tabular-nums">{e?.latest ?? <span className="text-dim">Not set</span>}</Td>
                <Td className="max-w-xs truncate">{e?.storeUrl ? <a href={e.storeUrl} target="_blank" rel="noreferrer" className="text-amber-ink hover:underline">{e.storeUrl}</a> : <span className="text-dim">Not set</span>}</Td>
                {manage && <Td className="text-right"><Button size="sm" variant="secondary" aria-label={`Edit ${platformName[p] ?? p} versions`} onClick={() => setEdit(p)}><Pencil className="size-3.5" aria-hidden />Edit</Button></Td>}
              </Tr>
            );
          })}
        </tbody>
      </Table>
      {edit && <VersionDialog key={edit} platform={edit} entry={saved[edit]} onClose={() => setEdit(null)} />}
    </SettingCard>
  );
}

const STATUS = { connected: ["ok", "Connected"], not_configured: ["warn", "Pending setup"], not_available: ["neutral", "Not in this release"] };
const words = (k) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const shown = (k, v) => (v === null || v === undefined ? "—" : typeof v === "boolean" ? (v ? "Yes" : "No") : /At$/.test(k) && typeof v === "string" ? fmtDateTime(v) || v : String(v));

/** Asks the server whether Firebase accepts its credentials. Runs only when an admin clicks; it sends no notification. */
function FirebaseCheck({ manage }) {
  const check = useMutation({ mutationFn: () => api.settings.checkPush() });
  const r = check.data;
  const tone = !r ? "neutral" : !r.configured ? "warn" : r.reachable ? "ok" : "bad";
  const headline = !r ? "" : !r.configured ? "Not set up on the server" : r.reachable ? "Reachable" : "Not reachable";
  return (
    <Card title="Push notifications (Firebase)" className="mb-4">
      <p className="mb-3 text-sm text-muted">Checks that the server can reach Firebase with its credentials. It does not send any notification to anyone.</p>
      {manage ? <Button variant="secondary" loading={check.isPending} onClick={() => check.mutate()}><HeartPulse className="size-4" aria-hidden />{r ? "Check again" : "Check Firebase connection"}</Button>
        : <p className="text-xs text-dim">Checking the connection needs the settings.manage permission.</p>}
      {check.isError && <p role="alert" className="mt-3 text-sm text-bad">{errMsg(check.error, MESSAGES)}</p>}
      {r && (
        <div role="status" aria-label="Firebase check result" className="mt-4 grid gap-2 rounded-lg border border-line-soft p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2"><Badge tone={tone}>{headline}</Badge>{r.message && <span className="min-w-0 break-words text-muted">{r.message}</span>}</div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
            <dt className="text-dim">Configured</dt><dd>{r.configured ? "Yes" : "No"}</dd>
            <dt className="text-dim">Project</dt><dd className="break-words">{r.projectId || "—"}</dd>
            <dt className="text-dim">Reachable</dt><dd>{r.reachable ? "Yes" : "No"}</dd>
            <dt className="text-dim">Firebase answered with</dt><dd>{r.status ?? "—"}</dd>
          </dl>
          {r.reachable && (r.status === 400 || r.status === 404) && <p className="text-xs text-dim">{r.status} is expected. The check sends a test-only request to a made-up device id, so Firebase let the server in and then refused that id. A credentials problem would answer 401 or 403.</p>}
          {r.configured && !r.reachable && (r.status === 401 || r.status === 403) && <p className="text-xs text-warn">Firebase refused the server. The Firebase Cloud Messaging API Admin role is missing for its account.</p>}
        </div>
      )}
    </Card>
  );
}

function Integrations({ manage }) {
  const q = useQuery({ queryKey: [...KEY, "integrations"], queryFn: async () => asList(await api.settings.integrations()) });
  const items = q.data ?? [];
  return (
    <>
    <FirebaseCheck manage={manage} />
    <QueryState query={q} isEmpty={!items.length} empty={{ title: "No integrations listed", text: "The server returned none." }}>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
        {items.map((i) => {
          const [tone, label] = STATUS[i.status] ?? ["neutral", i.status];
          const { note, ...rest } = i.details ?? {};
          return (
            // Not available in this release: shown, but greyed out so it does not look like something to set up.
            <li key={i.key} data-status={i.status} aria-disabled={i.status === "not_available" || undefined} className={`rounded-xl border border-line bg-surface p-4 shadow-card ${i.status === "not_available" ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{i.name}</p><Badge tone={tone}>{label}</Badge></div>
              {note && <p className="mt-2 text-sm text-muted">{note}</p>}
              {Object.keys(rest).length > 0 && <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">{Object.entries(rest).map(([k, v]) => <div key={k} className="contents"><dt className="text-dim">{words(k)}</dt><dd className="min-w-0 break-words">{shown(k, v)}</dd></div>)}</dl>}
            </li>
          );
        })}
      </ul>
    </QueryState>
    </>
  );
}

const TABS = [["settings", "App settings"], ["pages", "Pages"], ["avatars", "Avatars"], ["integrations", "Integrations"]];

export default function Settings() {
  const { can } = useStaff();
  const manage = can("settings.manage");
  const f = useFilters(); const tab = TABS.some(([k]) => k === f.get("tab")) ? f.get("tab") : "settings";
  const q = useQuery({ queryKey: KEY, queryFn: async () => asList(await api.settings.list()), enabled: tab === "settings" });
  const at = (key) => settingOf(q.data, key);
  return (
    <>
      <PageHead title="Settings" sub="What the apps read when they start, the pages they show, and the state of the services behind them. The apps pick up changes within 15 seconds." />
      <Tabs label="Settings sections" value={tab} onChange={(t) => f.setMany({ tab: t === "settings" ? "" : t })} items={TABS} />
      {tab === "settings" && (
        <>
          {!manage && <Notice tone="info" className="mb-4">You can view these settings but not change them. Changing them needs the settings.manage permission.</Notice>}
          <h2 className="mb-3 text-lg font-semibold">App settings</h2>
          {q.isPending ? <div aria-busy="true" aria-label="Loading" className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div> : (
            <QueryState query={q}>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
                <Maintenance key={`m-${at("maintenance")?.updatedAt}`} setting={at("maintenance")} manage={manage} />
                <PartialForm key={`s-${at("support")?.updatedAt}`} setting={at("support")} manage={manage} settingKey="support" title="Support contacts" description="Shown in the apps' help screen. Empty fields are hidden."
                  toForm={contactForm} changesOf={contactChanges} errorsOf={contactErrors}
                  fieldsOf={(field) => <>{field("email", "Email", { type: "email", inputMode: "email" })}{field("phone", "Phone", { inputMode: "tel" })}{field("whatsapp", "WhatsApp")}{field("hours", "Opening hours", {}, "For example Mon–Sat, 10am–7pm IST")}</>} />
                <PartialForm key={`l-${at("legal")?.updatedAt}`} setting={at("legal")} manage={manage} settingKey="legal" title="Legal links" description="Web addresses of the terms, privacy, refund and about pages. The written pages themselves are under the Pages tab."
                  toForm={legalForm} changesOf={legalChanges} errorsOf={legalErrors}
                  fieldsOf={(field) => <>{LEGAL_LINKS.map(([k, label]) => <div key={k}>{field(k, label, { placeholder: "https://…", inputMode: "url" })}</div>)}</>} />
                <AppVersions key={`v-${at("appVersions")?.updatedAt}`} setting={at("appVersions")} manage={manage} />
              </div>
            </QueryState>
          )}
        </>
      )}
      {tab === "pages" && (
        <>
          <p className="mb-4 max-w-3xl text-sm text-muted">The terms, privacy policy, refund policy and about text the apps show. Pages are written in Markdown and stay hidden until they are published. The web addresses of these pages are kept in <button type="button" className="text-amber-ink underline" onClick={() => f.setMany({ tab: "" })}>Legal links</button> under App settings.</p>
          <PagesPanel />
        </>
      )}
      {tab === "avatars" && <AvatarsPanel manage={manage} />}
      {tab === "integrations" && (
        <>
          <h2 className="mb-3 text-lg font-semibold">Integrations</h2>
          <p className="mb-3 text-sm text-muted">Services are connected on the server; no credentials are shown here.</p>
          <Integrations manage={manage} />
        </>
      )}
    </>
  );
}
