/** Categories, Languages and Genres share one screen (CATEGORIES_LANGUAGES_API.md). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, GripVertical, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, KebabMenu, Notice, Select, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { changedFields, followSlug } from "@/lib/rules";
import { SlugField } from "@/components/SlugField";
import { PageHead } from "@/components/ui";
import { asList, Pager, QueryState, SearchBox, useFilters, usePage } from "@/components/list";
import { ImageField } from "@/components/ImageField";

const IN_USE = "Titles still use it, so it cannot be deleted. Deactivate it instead (turn off Active).";
const MESSAGES = {
  NAME_TAKEN: "This name is already used.",
  SLUG_TAKEN: "This slug is already used.",
  CODE_TAKEN: "This language code already exists.",
  SLUG_REQUIRED: "Type a slug: this name has no English letters.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
  CATEGORY_IN_USE: IN_USE, LANGUAGE_IN_USE: IN_USE, GENRE_IN_USE: IN_USE,
  INVALID_COLOR: "Use a hex colour such as #1f3d42.",
};
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/** #abc → #aabbcc, for the colour picker (it only takes the long form). */
const longHex = (c) => (/^#[0-9a-fA-F]{3}$/.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join("")}` : c);
const IMAGES = [["posterUrl", "Poster", "poster"], ["bannerUrl", "Banner", "banner"], ["thumbnailUrl", "Thumbnail", "thumbnail"]];

/** images: the artwork each kind takes (genres: one 16:9 tile picture). */
const ALL_IMAGES = ["bannerUrl", "posterUrl", "thumbnailUrl"];
const KINDS = {
  categories: { title: "Categories", one: "category", sub: "Rows and menus in the apps, in this order.", dialog: "Shown as a row and a menu item in the apps.", manage: "categories.manage", reorder: true, search: true, images: ALL_IMAGES },
  languages: { title: "Languages", one: "language", sub: "Content languages for browsing, audio languages for the player.", dialog: "Used to tag titles and to name audio tracks.", manage: "languages.manage", reorder: true, images: ALL_IMAGES },
  genres: { title: "Genres", one: "genre", sub: "Genre tiles and filters in the apps, in this order.", dialog: "Titles can have several genres. The picture and colour are used for the genre tile.", manage: "content.edit", reorder: true, images: ["thumbnailUrl"] },
};

const blank = (kind) => ({
  name: "", ...(kind !== "languages" && { slug: "" }), ...(kind === "categories" && { description: "" }),
  ...(kind === "languages" && { code: "", nativeName: "", isContent: true, isAudio: true }),
  ...Object.fromEntries(KINDS[kind].images.map((k) => [k, ""])), color: "", isActive: true,
});
const toForm = (kind, item) => Object.fromEntries(Object.keys(blank(kind)).map((k) => [k, item[k] ?? blank(kind)[k]]));
/** Text the server accepts as null to clear it. */
const NULLABLE = ["description", "nativeName", "posterUrl", "bannerUrl", "thumbnailUrl", "color"];
const clean = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === "string" ? (x.trim() || (NULLABLE.includes(k) ? null : "")) : x]));

function EditDialog({ kind, item, onClose }) {
  const conf = KINDS[kind]; const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => (item ? toForm(kind, item) : blank(kind)));
  const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  // New items: the slug follows the name until it is typed by hand. Saved items keep theirs (it is a live address); "Make from name" is offered instead.
  const setName = (x) => setV((s) => ({ ...s, name: x, ...(!item && s.slug !== undefined && { slug: followSlug(s.slug, s.name, x) }) }));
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
    if (v.color.trim() && !HEX.test(v.color.trim())) return setErr(MESSAGES.INVALID_COLOR);
    save.mutate();
  };
  const image = (k) => { const [, label, imgKind] = IMAGES.find(([x]) => x === k); return <ImageField variant="tile" label={label} kind={imgKind} value={v[k]} onChange={set(k)} />; };
  const cover = v.bannerUrl || v.thumbnailUrl || v.posterUrl;
  const tint = HEX.test(v.color.trim()) ? v.color.trim() : null;
  return (
    <Dialog open onClose={onClose} title={item ? `Edit ${item.name}` : `New ${conf.one}`} description={conf.dialog}
      className="w-[min(62rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="tax-form" loading={save.isPending}>{item ? "Save changes" : `Create ${conf.one}`}</Button></>}>
      <form id="tax-form" onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          {err && <Notice tone="bad">{err}</Notice>}
          <Section title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" hint={kind === "languages" ? "English name" : undefined}>{(p) => <Input {...p} autoFocus maxLength={80} placeholder={kind === "languages" ? "Hindi" : kind === "genres" ? "Crime" : "Action"} value={v.name} onChange={(e) => setName(e.target.value)} />}</Field>
              {kind === "languages"
                ? <Field label="Code" hint="ISO code: hi, ta, bho, en-IN">{(p) => <Input {...p} placeholder="hi" className="font-mono" value={v.code} onChange={(e) => set("code")(e.target.value)} />}</Field>
                : <SlugField className="sm:col-span-2" value={v.slug} onChange={set("slug")} name={v.name} placeholder={kind === "genres" ? "crime" : "action-thriller"}
                    hint={item ? "Changing it changes the address used by the apps." : undefined} />}
              {kind === "languages" && <Field label="Native name" hint="In its own script" className="sm:col-span-2">{(p) => <Input {...p} placeholder="हिन्दी" value={v.nativeName} onChange={(e) => set("nativeName")(e.target.value)} />}</Field>}
              {kind === "categories" && (
                <Field label="Description" hint={`Optional · ${v.description.length}/500`} className="sm:col-span-2">
                  {(p) => <Textarea {...p} rows={3} maxLength={500} placeholder="High-octane thrillers, chases and stunts" value={v.description} onChange={(e) => set("description")(e.target.value)} />}
                </Field>
              )}
            </div>
          </Section>
          <Section title="Colour">
            <Field label="Tile colour (optional)" hint="Shown behind the name on the tile, and instead of a picture when there is none. Hex, e.g. #1f3d42.">
              {(p) => (
                <div className="flex items-center gap-2">
                  <input type="color" aria-label="Pick a colour" value={tint ? longHex(tint) : "#1f3d42"} onChange={(e) => set("color")(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-line bg-surface-2 p-1" />
                  <Input {...p} className="font-mono" maxLength={7} placeholder="#1f3d42" value={v.color} onChange={(e) => set("color")(e.target.value)} />
                  {v.color && <Button variant="ghost" size="sm" onClick={() => set("color")("")}>Clear</Button>}
                </div>
              )}
            </Field>
          </Section>
          {kind === "languages" && (
            <Section title="Used for">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToggleCard on={v.isContent}><Switch label="Content language" description="Titles can be tagged in it and browsed by it" checked={v.isContent} onChange={set("isContent")} /></ToggleCard>
                <ToggleCard on={v.isAudio}><Switch label="Audio language" description="Offered as an audio track" checked={v.isAudio} onChange={set("isAudio")} /></ToggleCard>
              </div>
            </Section>
          )}
          <Section title="Visibility">
            <ToggleCard on={v.isActive}><Switch label={v.isActive ? "Active" : "Inactive"} description={v.isActive ? "Shown in the apps" : "Kept here but hidden in the apps"} checked={v.isActive} onChange={set("isActive")} /></ToggleCard>
          </Section>
        </div>

        {(
          <div className="grid content-start gap-4 rounded-2xl border border-line-soft bg-bg/40 p-4">
            <Section title="Artwork">
              {kind === "genres"
                ? image("thumbnailUrl")
                : (
                  <div className="grid gap-4">
                    {image("bannerUrl")}
                    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">{image("posterUrl")}{image("thumbnailUrl")}</div>
                  </div>
                )}
            </Section>
            <Section title="Preview">
              <div className="relative aspect-[16/7] overflow-hidden rounded-xl border border-line bg-surface-3">
                {cover ? <img src={cover} alt="" className="absolute inset-0 size-full object-cover" /> : tint ? <div className="absolute inset-0" style={{ background: tint }} /> : <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgb(255_179_60/0.25),transparent_60%)]" />}
                <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-transparent" style={tint && cover ? { background: `linear-gradient(to top, ${tint}, transparent 75%)` } : undefined} />
                <div className="absolute inset-x-0 bottom-0 p-3.5">
                  <p className="truncate font-display text-xl text-white">{v.name.trim() || `Your ${conf.one}`}{v.nativeName?.trim() && <span className="ml-2 text-base font-normal text-white/70">{v.nativeName}</span>}</p>
                  {v.description?.trim() && <p className="truncate text-xs text-white/70">{v.description}</p>}
                </div>
                {!v.isActive && <span className="absolute right-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white/80">Hidden</span>}
              </div>
            </Section>
          </div>
        )}
      </form>
    </Dialog>
  );
}

const Section = ({ title, children }) => (
  <section className="grid gap-3">
    <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-dim">{title}</h3>
    {children}
  </section>
);
const ToggleCard = ({ on, children }) => <div className={`rounded-xl border p-3.5 transition-colors ${on ? "border-amber/40 bg-amber/5" : "border-line-soft bg-surface-2/50"}`}>{children}</div>;

function Taxonomy({ kind }) {
  const conf = KINDS[kind]; const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const manage = can(conf.manage);
  const query = { ...(conf.search && { search: f.get("search") }), ...(kind === "languages" && { type: f.get("type") }), status: f.get("status") };
  const filtered = Object.values(query).some(Boolean);
  const key = [kind, query];
  const q = useQuery({ queryKey: key, queryFn: async () => asList(await api[kind].list(query)) });
  const items = q.data ?? [];
  const pg = usePage(items); // the server sends the whole list; it is paged here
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
  /** Moves the row at `from` to `to` and saves the new order. */
  const moveTo = (from, to) => { if (from === to || to < 0 || to >= items.length) return; const next = [...items]; next.splice(to, 0, next.splice(from, 1)[0]); reorder.mutate(next); };
  const canOrder = conf.reorder && manage;
  const orderLocked = filtered || reorder.isPending;
  // Drag to reorder, started from the grip only (the row is draggable only while the grip is pressed).
  const [armed, setArmed] = useState(null); const [drag, setDrag] = useState(null); const [over, setOver] = useState(null);
  const endDrag = () => { setArmed(null); setDrag(null); setOver(null); };
  const dragProps = (item, i) => !canOrder || orderLocked ? {} : {
    draggable: armed === item.id,
    onDragStart: (e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", item.id); setDrag(i); },
    onDragOver: (e) => { if (drag === null) return; e.preventDefault(); setOver(i); },
    onDrop: (e) => { e.preventDefault(); if (drag !== null) moveTo(drag, i); endDrag(); },
    onDragEnd: endDrag,
  };
  const actions = (item, i) => [
    { label: "Edit", icon: <Pencil aria-hidden />, onSelect: () => setEdit(item) },
    canOrder && { label: "Move up", icon: <ArrowUp aria-hidden />, disabled: orderLocked || i === 0, onSelect: () => moveTo(i, i - 1) },
    canOrder && { label: "Move down", icon: <ArrowDown aria-hidden />, disabled: orderLocked || i === items.length - 1, onSelect: () => moveTo(i, i + 1) },
    { label: item.isActive ? "Deactivate" : "Activate", icon: <Power aria-hidden />, disabled: patch.isPending, onSelect: () => patch.mutate({ id: item.id, isActive: !item.isActive }) },
    { label: "Delete", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setDel(item) },
  ];
  const statusFilter = <Select variant="filter" aria-label="Status" className="[&_button]:bg-surface-2" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />;
  return (
    <>
      <PageHead title={conf.title} sub={conf.sub} actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New {conf.one}</Button>} />
      <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface p-4">
        {conf.search && <SearchBox label="Search categories" className="sm:w-auto sm:flex-1 [&_input]:bg-surface-2" value={f.get("search")} onChange={(v) => f.set("search", v)} />}
        {kind === "languages" && <Select variant="filter" aria-label="Used for" className="[&_button]:bg-surface-2" value={f.get("type")} onChange={(v) => f.set("type", v)} options={[{ value: "", label: "Used for: Content and audio" }, { value: "content", label: "Content languages" }, { value: "audio", label: "Audio languages" }]} />}
        {statusFilter}
      </div>
      {canOrder && filtered && <p className="-mt-1 mb-3 text-xs text-dim">Clear the filters to change the order.</p>}
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: `No ${kind} match`, text: "Change the search or the filters." } : { title: `No ${kind} yet`, text: `Add the first ${conf.one}.` }}>
        <Table caption={conf.title} className="rounded-2xl bg-surface">
          <THead>
            {canOrder && <Th className={kind !== "languages" ? "w-24 pl-4" : "w-16 pl-4"}>Order</Th>}
            <Th className={canOrder ? "" : "pl-4"}>Name</Th><Th>{kind === "languages" ? "Code" : "Slug"}</Th>{kind === "languages" && <Th>Used for</Th>}<Th className="w-24">Active</Th>
            <Th className="w-14"><span className="sr-only">Actions</span></Th>
          </THead>
          <tbody>
            {pg.rows.map((item, j) => {
              const i = pg.offset + j; // position in the whole list (ordering works across pages)
              const off = !item.isActive, img = item.thumbnailUrl || item.posterUrl || item.bannerUrl;
              return (
                <Tr key={item.id} {...dragProps(item, i)} className={`${drag === i ? "opacity-40" : ""} ${over === i && drag !== null && drag !== i ? "shadow-[inset_0_2px_0_var(--color-amber)]" : ""}`}>
                  {canOrder && (
                    <Td className="whitespace-nowrap pl-4">
                      <span className="flex items-center gap-0.5 text-dim">
                        <span aria-hidden title={orderLocked ? undefined : "Drag to reorder"} onPointerDown={() => setArmed(item.id)} onPointerUp={() => setArmed(null)}
                          className={`grid size-7 place-items-center rounded-md ${orderLocked ? "opacity-40" : "cursor-grab hover:bg-surface-2 hover:text-text active:cursor-grabbing"}`}><GripVertical className="size-4" /></span>
                        {kind !== "languages" && <>
                          <button type="button" aria-label={`Move ${item.name} up`} disabled={orderLocked || i === 0} onClick={() => moveTo(i, i - 1)} className="grid size-6 place-items-center rounded-md hover:bg-surface-2 hover:text-text disabled:opacity-30 disabled:hover:bg-transparent"><ChevronUp className="size-3.5" /></button>
                          <button type="button" aria-label={`Move ${item.name} down`} disabled={orderLocked || i === items.length - 1} onClick={() => moveTo(i, i + 1)} className="grid size-6 place-items-center rounded-md hover:bg-surface-2 hover:text-text disabled:opacity-30 disabled:hover:bg-transparent"><ChevronDown className="size-3.5" /></button>
                        </>}
                      </span>
                    </Td>
                  )}
                  <Td className={canOrder ? "py-3" : "py-3 pl-4"}>
                    <div className="flex items-center gap-3">
                      {img
                        ? <img src={img} alt="" className={`size-10 shrink-0 rounded-md object-cover ${off ? "opacity-50 grayscale" : ""}`} style={item.color ? { boxShadow: `inset 0 -4px 0 ${item.color}` } : undefined} />
                        : <span aria-hidden className={`size-10 shrink-0 rounded-md ${item.color ? "" : "bg-surface-3"} ${off ? "opacity-50" : ""}`} style={item.color ? { background: item.color } : undefined} />}
                      <div className="min-w-0">
                        <p className={off ? "font-medium text-muted" : "font-semibold"}>{item.name}{item.nativeName && <span className="ml-2 font-normal text-muted">{item.nativeName}</span>}</p>
                        {item.description && <p className="max-w-md truncate text-xs text-dim">{item.description}</p>}
                      </div>
                    </div>
                  </Td>
                  <Td className="font-mono text-xs text-muted">{kind === "languages" ? item.code : item.slug}</Td>
                  {kind === "languages" && <Td><span className="flex flex-wrap gap-1">{item.isContent && <Badge tone="info">content</Badge>}{item.isAudio && <Badge tone="amber">audio</Badge>}</span></Td>}
                  <Td>{manage ? <Switch compact label={`${item.name} active`} checked={!!item.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: item.id, isActive: on })} /> : <Badge tone={item.isActive ? "ok" : "neutral"}>{item.isActive ? "active" : "inactive"}</Badge>}</Td>
                  <Td className="pr-4 text-right">{manage && <KebabMenu label={`Actions for ${item.name}`} items={actions(item, i)} />}</Td>
                </Tr>
              );
            })}
          </tbody>
          <Pager {...pg.pager} />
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
