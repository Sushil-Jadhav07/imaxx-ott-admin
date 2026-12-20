/** Categories, Languages and Genres share one screen (CATEGORIES_LANGUAGES_API.md). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Select, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { changedFields } from "@/lib/rules";
import { PageHead } from "@/components/ui";
import { asList, QueryState, SearchBox, useFilters } from "@/components/list";
import { ImageField } from "@/components/ImageField";

const IN_USE = "Titles still use it, so it cannot be deleted. Deactivate it instead (turn off Active).";
const MESSAGES = {
  NAME_TAKEN: "This name is already used.",
  SLUG_TAKEN: "This slug is already used.",
  CODE_TAKEN: "This language code already exists.",
  SLUG_REQUIRED: "Type a slug: this name has no English letters.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
  CATEGORY_IN_USE: IN_USE, LANGUAGE_IN_USE: IN_USE, GENRE_IN_USE: IN_USE,
};
const IMAGES = [["posterUrl", "Poster", "poster"], ["bannerUrl", "Banner", "banner"], ["thumbnailUrl", "Thumbnail", "thumbnail"]];

const KINDS = {
  categories: { title: "Categories", one: "category", sub: "Rows and menus in the apps, in this order.", manage: "categories.manage", reorder: true, search: true, images: true },
  languages: { title: "Languages", one: "language", sub: "Content languages for browsing, audio languages for the player.", manage: "languages.manage", reorder: true, images: true },
  genres: { title: "Genres", one: "genre", sub: "Shown alphabetically in the apps.", manage: "content.edit" },
};

const blank = (kind) => ({
  name: "", ...(kind !== "languages" && { slug: "" }), ...(kind === "categories" && { description: "" }),
  ...(kind === "languages" && { code: "", nativeName: "", isContent: true, isAudio: true }),
  ...(kind !== "genres" && { posterUrl: "", bannerUrl: "", thumbnailUrl: "" }), isActive: true,
});
const toForm = (kind, item) => Object.fromEntries(Object.keys(blank(kind)).map((k) => [k, item[k] ?? blank(kind)[k]]));
/** Text the server accepts as null to clear it. */
const NULLABLE = ["description", "nativeName", "posterUrl", "bannerUrl", "thumbnailUrl"];
const clean = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === "string" ? (x.trim() || (NULLABLE.includes(k) ? null : "")) : x]));

function EditDialog({ kind, item, onClose }) {
  const conf = KINDS[kind]; const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => (item ? toForm(kind, item) : blank(kind)));
  const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      const body = clean(v);
      // Optional fields left empty are not sent on create; on edit only the changes are sent.
      if (!item) return api[kind].create(Object.fromEntries(Object.entries(body).filter(([, x]) => x !== "" && x !== null)));
      const changes = changedFields(clean(toForm(kind, item)), body);
      if (changes.slug === "") delete changes.slug;
      return api[kind].update(item.id, changes);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: [kind] }); toast(item ? "Saved" : `New ${conf.one} added`); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (!v.name.trim()) return setErr("Enter a name.");
    if (kind === "languages" && !/^[a-z]{2,3}(-[A-Z]{2})?$/.test(v.code.trim())) return setErr("Enter an ISO language code such as hi, ta, bho or en-IN.");
    if (v.slug?.trim() && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug.trim())) return setErr("A slug uses lowercase English letters, numbers and dashes.");
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title={item ? `Edit ${item.name}` : `New ${conf.one}`} className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="tax-form" loading={save.isPending}>Save</Button></>}>
      <form id="tax-form" onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" hint={kind === "languages" ? "English name" : undefined}>{(p) => <Input {...p} autoFocus maxLength={80} value={v.name} onChange={(e) => set("name")(e.target.value)} />}</Field>
          {kind === "languages"
            ? <Field label="Code" hint="hi, ta, bho, en-IN">{(p) => <Input {...p} value={v.code} onChange={(e) => set("code")(e.target.value)} />}</Field>
            : <Field label="Slug (optional)" hint="Made from the name when empty">{(p) => <Input {...p} value={v.slug} onChange={(e) => set("slug")(e.target.value)} />}</Field>}
          {kind === "languages" && <Field label="Native name" hint="In its own script" className="sm:col-span-2">{(p) => <Input {...p} value={v.nativeName} onChange={(e) => set("nativeName")(e.target.value)} />}</Field>}
          {kind === "categories" && <Field label="Description (optional)" className="sm:col-span-2">{(p) => <Textarea {...p} maxLength={500} value={v.description} onChange={(e) => set("description")(e.target.value)} />}</Field>}
        </div>
        {kind === "languages" && <>
          <Switch label="Content language" description="Titles can be tagged in it and browsed by it" checked={v.isContent} onChange={set("isContent")} />
          <Switch label="Audio language" description="Offered as an audio track" checked={v.isAudio} onChange={set("isAudio")} />
        </>}
        <Switch label="Active" description="Inactive items stay here but are hidden in the apps" checked={v.isActive} onChange={set("isActive")} />
        {conf.images && <div className="grid gap-4 sm:grid-cols-2">{IMAGES.map(([k, label, imgKind]) => <ImageField key={k} label={label} kind={imgKind} value={v[k]} onChange={set(k)} />)}</div>}
      </form>
    </Dialog>
  );
}

function Taxonomy({ kind }) {
  const conf = KINDS[kind]; const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const manage = can(conf.manage);
  const query = { ...(conf.search && { search: f.get("search") }), ...(kind === "languages" && { type: f.get("type") }), status: f.get("status") };
  const filtered = Object.values(query).some(Boolean);
  const key = [kind, query];
  const q = useQuery({ queryKey: key, queryFn: async () => asList(await api[kind].list(query)) });
  const items = q.data ?? [];
  const patch = useMutation({
    mutationFn: ({ id, isActive }) => api[kind].update(id, { isActive }),
    onSuccess: (_d, x) => toast(x.isActive ? "Activated" : "Deactivated"),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: [kind] }),
  });
  const reorder = useMutation({
    mutationFn: (next) => api[kind].reorder(next.map((x) => x.id)),
    onMutate: (next) => qc.setQueryData(key, next),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: [kind] }),
  });
  const move = (i, by) => { const next = [...items]; [next[i], next[i + by]] = [next[i + by], next[i]]; reorder.mutate(next); };
  return (
    <>
      <PageHead title={conf.title} sub={conf.sub} actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New {conf.one}</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        {conf.search && <SearchBox label="Search categories" value={f.get("search")} onChange={(v) => f.set("search", v)} />}
        {kind === "languages" && <Select variant="filter" aria-label="Used for" value={f.get("type")} onChange={(v) => f.set("type", v)} options={[{ value: "", label: "Content and audio" }, { value: "content", label: "Content languages" }, { value: "audio", label: "Audio languages" }]} />}
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
      </div>
      {conf.reorder && manage && filtered && <p className="mb-3 text-xs text-dim">Clear the filters to change the order.</p>}
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: `No ${kind} match`, text: "Change the search or the filters." } : { title: `No ${kind} yet`, text: `Add the first ${conf.one}.` }}>
        <Table caption={conf.title}>
          <THead>{conf.reorder && manage && <Th className="w-20">Order</Th>}<Th>Name</Th><Th>{kind === "languages" ? "Code" : "Slug"}</Th>{kind === "languages" && <Th>Used for</Th>}<Th>Active</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {items.map((item, i) => (
              <Tr key={item.id}>
                {conf.reorder && manage && (
                  <Td className="whitespace-nowrap">
                    <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${item.name} up`} disabled={filtered || i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                    <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${item.name} down`} disabled={filtered || i === items.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                  </Td>
                )}
                <Td>
                  <div className="flex items-center gap-3">
                    {conf.images && (item.thumbnailUrl || item.posterUrl || item.bannerUrl) && <img src={item.thumbnailUrl || item.posterUrl || item.bannerUrl} alt="" className="size-10 shrink-0 rounded object-cover" />}
                    <div className="min-w-0"><p className="font-medium">{item.name}{item.nativeName && <span className="ml-2 font-normal text-muted">{item.nativeName}</span>}</p>{item.description && <p className="max-w-md truncate text-xs text-dim">{item.description}</p>}</div>
                  </div>
                </Td>
                <Td className="text-muted">{kind === "languages" ? item.code : item.slug}</Td>
                {kind === "languages" && <Td><span className="flex flex-wrap gap-1">{item.isContent && <Badge tone="info">content</Badge>}{item.isAudio && <Badge tone="amber">audio</Badge>}</span></Td>}
                <Td>{manage ? <Switch compact label={`${item.name} active`} checked={!!item.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: item.id, isActive: on })} /> : <Badge tone={item.isActive ? "ok" : "neutral"}>{item.isActive ? "active" : "inactive"}</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">{manage && <><Button variant="secondary" size="sm" className="mr-2" aria-label={`Edit ${item.name}`} onClick={() => setEdit(item)}>Edit</Button><Button variant="danger" size="sm" aria-label={`Delete ${item.name}`} onClick={() => setDel(item)}>Delete</Button></>}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </QueryState>
      {edit !== undefined && <EditDialog key={edit?.id ?? "new"} kind={kind} item={edit} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="Deleting cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api[kind].remove(del.id); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: [kind] }); toast("Deleted"); }} />
    </>
  );
}

export default function TaxonomyPage({ kind }) {
  return <Taxonomy key={kind} kind={kind} />;
}
