/** Settings → Pages: terms, privacy, refund policy and about, written in Markdown. Reading needs settings.view or settings.manage, writing settings.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus2, FileText, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, ConfirmDialog, Field, Input, Notice, Segmented, Textarea, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { PAGE_BODY_MAX, PAGE_MESSAGES, PAGE_TITLE_MAX, pageChanges, pageErrors, pageForm } from "@/lib/pagesForm";
import { Card } from "@/components/ui";
import { QueryState } from "@/components/list";
import { Markdown } from "@/components/Markdown";
import { useFormErrors } from "@/components/useFormErrors";

const LIST = ["settings", "pages"];

function EditorForm({ slug, saved, suggestedTitle, manage, onDirty, onCreated, onGone }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const isNew = !saved;
  const [v, setV] = useState(() => (saved ? pageForm(saved) : { title: suggestedTitle ?? "", body: "" }));
  const [mode, setMode] = useState("write"); const [confirm, setConfirm] = useState(null);
  const form = useFormErrors({ fields: ["title", "body"], messages: PAGE_MESSAGES, codeFields: { PAGE_INCOMPLETE: "body" } });
  const changes = pageChanges(saved, v, { isNew });
  const dirty = isNew ? v.body.trim() !== "" || v.title.trim() !== (suggestedTitle ?? "") : Object.keys(changes).length > 0;
  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);

  const done = (data, message) => { qc.setQueryData([...LIST, "one", slug], data); qc.invalidateQueries({ queryKey: LIST }); toast(message); };
  const save = useMutation({
    mutationFn: (body) => api.pages.save(slug, body),
    onSuccess: (data, body) => { done(data, isNew ? "Page created. It is not published yet." : "isPublished" in body ? (data.isPublished ? "Page published" : "Page unpublished") : "Page saved"); if (isNew) onCreated(); },
  });
  const remove = useMutation({
    mutationFn: () => api.pages.remove(slug),
    onSuccess: () => { qc.removeQueries({ queryKey: [...LIST, "one", slug] }); qc.invalidateQueries({ queryKey: LIST }); toast("Page deleted"); onGone(); },
  });
  const submit = (e) => {
    e.preventDefault(); form.clear();
    if (!form.check(pageErrors(v))) return;
    save.mutate(isNew ? { ...changes, isPublished: false } : changes, { onError: form.fromServer });
  };
  const run = (mutation, arg) => async () => { try { await mutation.mutateAsync(arg); } catch (e) { throw new Error(errMsg(e, PAGE_MESSAGES), { cause: e }); } };
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const live = saved?.isPublished;
  return (
    <Card title={isNew ? `New page: ${suggestedTitle ?? slug}` : v.title || saved.title} actions={saved && <Badge tone={live ? "ok" : "neutral"}>{live ? "Published" : "Unpublished"}</Badge>}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        {live && manage && <Notice tone="info">This page is published. Saved changes show in the apps.</Notice>}
        <Field label="Title" error={form.errors.title}>{(p) => <Input {...p} disabled={!manage} maxLength={PAGE_TITLE_MAX} value={v.title} onChange={set("title")} />}</Field>
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-muted">Text (Markdown)</span>
            <Segmented label="Editor view" value={mode} onChange={setMode} options={[{ value: "write", label: "Write" }, { value: "preview", label: "Preview" }]} />
          </div>
          {mode === "write" ? (
            <Field label="Page text" error={form.errors.body} hint={`${v.body.length.toLocaleString("en-IN")} of ${PAGE_BODY_MAX.toLocaleString("en-IN")} characters. Use # for headings, - for lists, **bold** and [link](https://…).`} className="[&>label]:sr-only">
              {(p) => <Textarea {...p} disabled={!manage} maxLength={PAGE_BODY_MAX} value={v.body} onChange={set("body")} className="min-h-80 font-mono text-[13px]" />}
            </Field>
          ) : (
            <div aria-label="Preview of the page" className="min-h-80 rounded-md border border-line bg-surface-2 p-4"><Markdown source={v.body} empty="There is no text to preview yet." /></div>
          )}
        </div>
        {saved && <p className="text-xs text-dim">Version {saved.version} · last changed {fmtDateTime(saved.updatedAt)}{saved.updatedBy ? ` by ${saved.updatedBy.name || saved.updatedBy.email}` : ""}</p>}
        {manage ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={save.isPending && confirm === null} disabled={!isNew && !dirty}>{isNew ? "Create page" : "Save changes"}</Button>
            {saved && <Button variant="secondary" disabled={dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => setConfirm("publish")}>{live ? "Unpublish" : "Publish"}</Button>}
            {saved && <Button variant="danger" className="ml-auto" onClick={() => setConfirm("delete")}><Trash2 className="size-4" aria-hidden />Delete</Button>}
          </div>
        ) : <p className="text-xs text-dim">You can read pages but not change them. Writing needs the settings.manage permission.</p>}
      </form>
      <ConfirmDialog open={confirm === "publish"} onClose={() => setConfirm(null)} title={live ? "Unpublish this page?" : "Publish this page?"} confirmLabel={live ? "Unpublish" : "Publish"} danger={live}
        description={live ? `"${saved?.title}" will no longer be shown in the apps. The text is kept.` : `"${saved?.title}" will be shown in the apps.`}
        onConfirm={run(save, { isPublished: !live })} />
      <ConfirmDialog open={confirm === "delete"} onClose={() => setConfirm(null)} title="Delete this page?" confirmLabel="Delete page" danger
        description={`"${saved?.title}" and its text will be removed${live ? " and will disappear from the apps" : ""}. This cannot be undone.`}
        onConfirm={run(remove)} />
    </Card>
  );
}

function Editor({ slug, isNew, suggestedTitle, manage, onDirty, onCreated, onGone }) {
  const one = useQuery({ queryKey: [...LIST, "one", slug], queryFn: () => api.pages.get(slug), enabled: !isNew });
  if (isNew) return <EditorForm slug={slug} suggestedTitle={suggestedTitle} manage={manage} onDirty={onDirty} onCreated={onCreated} onGone={onGone} />;
  return (
    <QueryState query={one}>
      {one.data && <EditorForm key={`${one.data.version}-${one.data.updatedAt}-${one.data.isPublished}`} slug={slug} saved={one.data} manage={manage} onDirty={onDirty} onCreated={onCreated} onGone={onGone} />}
    </QueryState>
  );
}

export function PagesPanel() {
  const { can } = useStaff(); const manage = can("settings.manage");
  const q = useQuery({ queryKey: LIST, queryFn: () => api.pages.list() });
  const [sel, setSel] = useState(null); const [ask, setAsk] = useState(null);
  const dirty = useRef(false);
  const onDirty = useCallback((d) => { dirty.current = d; }, []);
  const choose = (next) => { if (dirty.current && next?.slug !== sel?.slug) setAsk(next); else setSel(next); };
  const pages = q.data?.pages ?? [], suggested = q.data?.suggested ?? [];
  return (
    <>
      {!manage && <Notice tone="info" className="mb-4">You can read these pages but not change them. Changing them needs the settings.manage permission.</Notice>}
      <QueryState query={q} isEmpty={!pages.length && !suggested.length} empty={{ title: "No pages yet", text: "The server lists no pages and suggests none." }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav aria-label="Pages" className="grid content-start gap-4">
            <Card title="Pages">
              {pages.length ? (
                <ul className="grid gap-1.5">
                  {pages.map((p) => (
                    <li key={p.slug}>
                      <button type="button" aria-current={sel?.slug === p.slug && !sel.isNew ? "page" : undefined} onClick={() => choose({ slug: p.slug, isNew: false })}
                        className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left hover:bg-text/[0.04] ${sel?.slug === p.slug && !sel.isNew ? "border-amber bg-amber/10" : "border-line-soft"}`}>
                        <FileText className="size-4 shrink-0 text-dim" aria-hidden />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.title}</span><span className="block truncate text-xs text-dim">/{p.slug} · version {p.version}</span></span>
                        <Badge tone={p.isPublished ? "ok" : "neutral"}>{p.isPublished ? "Published" : "Unpublished"}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">No page has been written yet.</p>}
            </Card>
            {suggested.length > 0 && (
              <Card title="Not written yet">
                <ul className="grid gap-1.5">
                  {suggested.map((s) => (
                    <li key={s.slug} className="flex items-center gap-3 rounded-lg border border-dashed border-line p-2.5">
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.title}</span><span className="block truncate text-xs text-dim">/{s.slug}</span></span>
                      {manage ? <Button size="sm" variant="secondary" aria-label={`Create ${s.title}`} onClick={() => choose({ slug: s.slug, isNew: true, title: s.title })}><FilePlus2 className="size-3.5" aria-hidden />Create</Button> : <span className="text-xs text-dim">Not created</span>}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </nav>
          <div className="min-w-0">
            {sel ? <Editor key={`${sel.slug}-${sel.isNew}`} slug={sel.slug} isNew={sel.isNew} suggestedTitle={sel.title} manage={manage} onDirty={onDirty}
              onCreated={() => setSel((s) => (s ? { slug: s.slug, isNew: false } : s))} onGone={() => { dirty.current = false; setSel(null); }} />
              : <Card><p className="text-sm text-muted">{pages.length || suggested.length ? "Choose a page to read or edit it." : ""}</p></Card>}
          </div>
        </div>
      </QueryState>
      <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} title="Discard your changes?" confirmLabel="Discard changes" danger description="This page has changes that are not saved. Opening another page throws them away."
        onConfirm={async () => { dirty.current = false; setSel(ask); }} />
    </>
  );
}

