/** Website enquiries: the forms on imaxxtvdigital.com. Reading needs enquiries.view or enquiries.manage; changing needs enquiries.manage. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Paperclip, Phone, Settings2, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Notice, Select, Skeleton, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { ENQUIRY_FORMS, ENQUIRY_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { DownloadButton } from "@/components/DownloadButton";

const KEY = ["enquiries"];
const formLabel = Object.fromEntries(ENQUIRY_FORMS);
const statusLabel = Object.fromEntries(ENQUIRY_STATUSES);
const TONE = { new: "amber", in_progress: "info", replied: "ok", closed: "neutral", spam: "bad" };
const MESSAGES = { CV_NOT_FOUND: "This enquiry has no CV.", ADMIN_NOT_FOUND: "Choose an active staff member." };
/** "projectTitle" → "Project title" */
const words = (k) => { const w = k.replace(/Url$/, "Link").replace(/([A-Z])/g, " $1").trim().toLowerCase(); return w[0].toUpperCase() + w.slice(1); };
const isLink = (v) => typeof v === "string" && /^https?:\/\//.test(v);

/* ───────────── Detail ───────────── */

function Detail({ id, onClose }) {
  const { can, me } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("enquiries.manage");
  const q = useQuery({ queryKey: [...KEY, "one", id], queryFn: () => api.enquiries.get(id) });
  const staff = useQuery({ queryKey: ["staff", { limit: 100 }], queryFn: () => api.staff.list({ limit: 100 }), enabled: manage && can("staff.view") });
  const [note, setNote] = useState(""); const [del, setDel] = useState(false);
  const done = (data, msg) => { qc.setQueryData([...KEY, "one", id], data); qc.invalidateQueries({ queryKey: KEY }); if (msg) toast(msg); };
  const update = useMutation({ mutationFn: (b) => api.enquiries.update(id, b), onSuccess: (d) => done(d, "Saved"), onError: (e) => toast(errMsg(e, MESSAGES), "bad") });
  const addNote = useMutation({ mutationFn: () => api.enquiries.addNote(id, note.trim()), onSuccess: (d) => { done(d, "Note added"); setNote(""); }, onError: (e) => toast(errMsg(e, MESSAGES), "bad") });
  const e = q.data;
  const people = (staff.data?.items ?? []).filter((p) => p.status === "active");
  const assignOptions = [{ value: "", label: "Nobody" }, ...(people.length ? people.map((p) => ({ value: p.id, label: p.name || p.email })) : me ? [{ value: me.id, label: `Me (${me.name || me.email})` }] : [])];
  if (e?.assignedTo && !assignOptions.some((o) => o.value === e.assignedTo.id)) assignOptions.push({ value: e.assignedTo.id, label: e.assignedTo.name || e.assignedTo.email });
  return (
    <>
      <Dialog open onClose={onClose} title={e ? `${e.formTitle} ${e.reference}` : "Enquiry"} description={e ? `Received ${fmtDateTime(e.createdAt)} from the ${e.page} page` : undefined}
        className="w-[min(56rem,calc(100vw-2rem))]"
        footer={<>
          {manage && e && <Button variant="ghost" className="mr-auto text-bad" onClick={() => setDel(true)}><Trash2 className="size-4" aria-hidden />Delete</Button>}
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </>}>
        {q.isPending ? <Skeleton className="h-72" /> : q.isError ? <Notice tone="bad">{errMsg(q.error)}</Notice> : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="grid content-start gap-4">
              <section className="rounded-xl border border-line p-4">
                <p className="text-lg font-semibold">{e.fullName}</p>
                {e.company && <p className="text-sm text-muted">{e.company}</p>}
                <div className="mt-2 flex flex-wrap gap-2 text-sm">
                  <a className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 hover:border-amber" href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.formTitle} ${e.reference}`)}`}><Mail className="size-4" aria-hidden />{e.email}</a>
                  {e.phone && <a className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 hover:border-amber" href={`tel:${e.phone.replace(/\s/g, "")}`}><Phone className="size-4" aria-hidden />{e.phone}</a>}
                </div>
              </section>
              <section className="grid gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dim">Details</h3>
                <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[12rem_minmax(0,1fr)]">
                  {Object.entries(e.fields ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-muted">{words(k)}</dt>
                      <dd className="min-w-0 whitespace-pre-wrap break-words">{isLink(v) ? <a className="text-amber-ink underline" href={v} target="_blank" rel="noreferrer">{v}</a> : String(v)}</dd>
                    </div>
                  ))}
                  {e.website && <><dt className="text-muted">Website</dt><dd className="break-words">{isLink(e.website) ? <a className="text-amber-ink underline" href={e.website} target="_blank" rel="noreferrer">{e.website}</a> : e.website}</dd></>}
                </dl>
              </section>
              {e.message && (
                <section className="grid gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dim">{e.formType === "job_application" ? "Cover letter" : e.formType === "content_submission" ? "Synopsis" : "Message"}</h3>
                  <p className="whitespace-pre-wrap rounded-xl bg-surface-2/60 p-3 text-sm">{e.message}</p>
                </section>
              )}
              {e.cv && (
                <DownloadButton className="justify-self-start" fetchFile={() => api.enquiries.cv(id)} filename={e.cv.fileName} messages={MESSAGES}>
                  CV: {e.cv.fileName} ({Math.round(e.cv.bytes / 1024)} KB)
                </DownloadButton>
              )}
              <p className="text-xs text-dim">Consent given {fmtDateTime(e.consentAt)}{e.ip ? ` · from ${e.ip}` : ""}</p>
            </div>

            <div className="grid content-start gap-4">
              <section className="grid gap-3 rounded-xl border border-line p-4">
                <Field label="Status">{(p) => <Select {...p} disabled={!manage || update.isPending} value={e.status} onChange={(status) => update.mutate({ status })} options={ENQUIRY_STATUSES.map(([value, label]) => ({ value, label }))} />}</Field>
                <Field label="Assigned to" hint={manage && !can("staff.view") ? "You can assign it to yourself." : undefined}>
                  {(p) => <Select {...p} disabled={!manage || update.isPending} value={e.assignedTo?.id ?? ""} onChange={(v) => update.mutate({ assignedTo: v || null })} options={assignOptions} />}
                </Field>
              </section>
              <section className="grid gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dim">Internal notes</h3>
                {e.notes.length === 0 && <p className="text-sm text-muted">No notes yet. Notes are for staff only.</p>}
                <ol className="grid gap-2">
                  {e.notes.map((n) => (
                    <li key={n.id} className="rounded-lg border border-line-soft bg-surface-2/40 p-2.5 text-sm">
                      <p className="whitespace-pre-wrap">{n.body}</p>
                      <p className="mt-1 text-xs text-dim">{n.by?.name || n.by?.email || "Staff"} · {fmtDateTime(n.createdAt)}</p>
                    </li>
                  ))}
                </ol>
                {manage && (
                  <form className="grid gap-2" onSubmit={(ev) => { ev.preventDefault(); if (note.trim()) addNote.mutate(); }}>
                    <Textarea aria-label="New note" rows={3} maxLength={5000} placeholder="e.g. Called back, sending the rate card" value={note} onChange={(ev) => setNote(ev.target.value)} />
                    <Button type="submit" size="sm" className="justify-self-end" disabled={!note.trim()} loading={addNote.isPending}>Add note</Button>
                  </form>
                )}
              </section>
            </div>
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={del} onClose={() => setDel(false)} title={`Delete ${e?.reference}?`} description="The enquiry, its notes and any CV are removed for good." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.enquiries.remove(id); } catch (err) { throw new Error(errMsg(err, MESSAGES), { cause: err }); } qc.invalidateQueries({ queryKey: KEY }); toast("Enquiry deleted"); onClose(); }} />
    </>
  );
}

/* ───────────── Email settings ───────────── */

const parseEmails = (text) => text.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

function SettingsDialog({ onClose }) {
  const qc = useQueryClient(); const { toast } = useToast(); const { can } = useStaff();
  const manage = can("enquiries.manage");
  const q = useQuery({ queryKey: [...KEY, "settings"], queryFn: api.enquiries.settings });
  const [v, setV] = useState(null); const [err, setErr] = useState("");
  const data = v ?? (q.data && {
    autoReply: q.data.autoReply,
    lists: Object.fromEntries(["default", ...ENQUIRY_FORMS.map(([k]) => k)].map((k) => [k, (q.data.notifyEmails[k] ?? []).join(", ")])),
  });
  const save = useMutation({
    mutationFn: () => api.enquiries.saveSettings({ autoReply: data.autoReply, notifyEmails: Object.fromEntries(Object.entries(data.lists).map(([k, t]) => [k, parseEmails(t)])) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: [...KEY, "settings"] }); toast("Email settings saved"); onClose(); },
    onError: (e) => setErr(errMsg(e)),
  });
  const submit = (ev) => {
    ev.preventDefault(); setErr("");
    for (const [k, t] of Object.entries(data.lists)) {
      const list = parseEmails(t);
      if (list.length > 10) return setErr(`${k === "default" ? "Default" : formLabel[k]}: at most 10 addresses.`);
      const bad = list.find((x) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
      if (bad) return setErr(`“${bad}” is not an email address.`);
    }
    save.mutate();
  };
  const setList = (k) => (t) => setV({ ...data, lists: { ...data.lists, [k]: t } });
  return (
    <Dialog open onClose={onClose} title="Enquiry emails" description="Who gets an email for each website form. Separate addresses with commas. Forms with no list of their own use the default list."
      className="w-[min(44rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button>{manage && <Button type="submit" form="enq-settings" loading={save.isPending}>Save</Button>}</>}>
      {!data ? <Skeleton className="h-64" /> : (
        <form id="enq-settings" onSubmit={submit} noValidate className="grid gap-4">
          {err && <Notice tone="bad">{err}</Notice>}
          <Switch label="Send the person a “we received it” email" description="With their reference number (ENQ-…)" checked={data.autoReply} disabled={!manage} onChange={(autoReply) => setV({ ...data, autoReply })} />
          <Field label="Default (all other forms)">{(p) => <Textarea {...p} rows={2} disabled={!manage} placeholder="info@imaxxtvdigital.com" value={data.lists.default} onChange={(ev) => setList("default")(ev.target.value)} />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            {ENQUIRY_FORMS.map(([k, label]) => (
              <Field key={k} label={label}>{(p) => <Textarea {...p} rows={2} disabled={!manage} placeholder="Uses the default list" value={data.lists[k]} onChange={(ev) => setList(k)(ev.target.value)} />}</Field>
            ))}
          </div>
        </form>
      )}
    </Dialog>
  );
}

/* ───────────── Page ───────────── */

export default function Enquiries() {
  const f = useFilters(); const { can } = useStaff();
  const [page, setPage] = useState(1); const [settings, setSettings] = useState(false);
  const open = f.get("open");
  const formType = f.get("form"), status = f.get("status"), assigned = f.get("assigned"), search = f.get("q");
  const sum = useQuery({ queryKey: [...KEY, "summary"], queryFn: api.enquiries.summary, refetchInterval: 60_000 });
  const query = { formType, status, assigned, q: search, page, limit: PAGE_SIZE };
  const q = useQuery({ queryKey: [...KEY, "list", query], queryFn: () => api.enquiries.list(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const counts = Object.fromEntries((sum.data?.forms ?? []).map((x) => [x.formType, x]));
  const set = (k, v) => { setPage(1); f.set(k, v); };
  const tabs = [["", "All", sum.data?.totalNew], ...ENQUIRY_FORMS.map(([k, l]) => [k, l, counts[k]?.new])];
  const filtered = Boolean(status || assigned || search);
  return (
    <>
      <PageHead title="Website enquiries" sub="Forms sent from imaxxtvdigital.com: contact, meetings, content, production, advertising, investors, partnerships, careers and casting."
        actions={<>
          <DownloadButton fetchFile={() => api.enquiries.export({ formType, status, assigned, q: search })} filename={`enquiries-${formType || "all"}.csv`}>Export CSV</DownloadButton>
          <Button variant="secondary" onClick={() => setSettings(true)}><Settings2 className="size-4" aria-hidden />Email settings</Button>
        </>} />
      {!can("enquiries.manage") && <Notice tone="info" className="mb-4">You can read enquiries but not change them. Handling them needs the enquiries.manage permission.</Notice>}
      <div role="tablist" aria-label="Forms" className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map(([k, label, n]) => (
          <button key={k || "all"} role="tab" aria-selected={formType === k} onClick={() => set("form", k)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${formType === k ? "border-amber bg-amber/15 font-semibold text-amber-ink" : "border-line bg-surface hover:border-amber/50"}`}>
            {label}{n > 0 && <span className="rounded-full bg-amber px-1.5 text-[11px] font-bold text-on-amber">{n}</span>}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface p-4">
        <SearchBox label="Search by name, email, phone, company or ENQ number" className="sm:w-auto sm:flex-1 [&_input]:bg-surface-2" value={search} onChange={(v) => set("q", v)} />
        <Select variant="filter" aria-label="Status" className="[&_button]:bg-surface-2" value={status} onChange={(v) => set("status", v)}
          options={[{ value: "", label: "All but spam" }, ...ENQUIRY_STATUSES.map(([value, label]) => ({ value, label: value === "spam" ? `Spam${sum.data?.spam ? ` (${sum.data.spam})` : ""}` : label }))]} />
        <Select variant="filter" aria-label="Assigned" className="[&_button]:bg-surface-2" value={assigned} onChange={(v) => set("assigned", v)}
          options={[{ value: "", label: "Anyone" }, { value: "me", label: "Assigned to me" }, { value: "none", label: "Not assigned" }]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No enquiries match", text: "Change the search or the filters." } : { title: "No enquiries yet", text: "Forms sent from the website appear here." }}>
        <Table caption="Website enquiries" className="rounded-2xl bg-surface" tableClassName="min-w-[52rem]">
          <THead><Th className="pl-4">Received</Th><Th>From</Th><Th>Form</Th><Th>About</Th><Th>Status</Th><Th>Assigned</Th></THead>
          <tbody>
            {items.map((x) => (
              <Tr key={x.id} className="cursor-pointer hover:bg-surface-2/50" onClick={() => f.set("open", x.id)}>
                <Td className="whitespace-nowrap pl-4 text-muted"><p>{fmtDateTime(x.createdAt)}</p><p className="font-mono text-xs text-dim">{x.reference}</p></Td>
                <Td>
                  <button type="button" className="text-left font-semibold hover:underline" onClick={(ev) => { ev.stopPropagation(); f.set("open", x.id); }}>{x.fullName}</button>
                  <p className="text-xs text-dim">{x.email}{x.company ? ` · ${x.company}` : ""}</p>
                </Td>
                <Td className="whitespace-nowrap text-sm">{formLabel[x.formType]}</Td>
                <Td className="max-w-[20rem]">
                  <p className="truncate text-sm">{x.subject}</p>
                  {x.preview && <p className="truncate text-xs text-dim">{x.preview}</p>}
                  {x.hasCv && <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted"><Paperclip className="size-3" aria-hidden />CV attached</span>}
                </Td>
                <Td><Badge tone={TONE[x.status]}>{statusLabel[x.status]}</Badge></Td>
                <Td className="text-sm text-muted">{x.assignedTo ? (x.assignedTo.name || x.assignedTo.email) : <span className="text-dim">—</span>}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={page} limit={PAGE_SIZE} total={q.data?.total} onPage={setPage} />
        </Table>
      </QueryState>
      {open && <Detail key={open} id={open} onClose={() => f.set("open", "")} />}
      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </>
  );
}

