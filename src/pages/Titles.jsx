/** Movies and series list with the filters of CONTENT_API.md. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, EyeOff, Film, Pencil, Plus, Rocket, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, KebabMenu, Notice, Select, statusTone, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, money, useStaff } from "@/lib/client";
import { ACCESS_TYPES, AGE_RATINGS, SORTS, TITLE_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { CONTENT_MESSAGES } from "@/components/content/messages";
import { MODERATION_MESSAGES } from "@/components/community/messages";
import { SlugField } from "@/components/SlugField";
import { followSlug } from "@/lib/rules";

const LIMIT = PAGE_SIZE;
const KEYS = ["search", "type", "status", "languageId", "categoryId", "genreId", "accessType", "featured", "comingSoon", "sort"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function NewTitle({ type, onClose }) {
  const navigate = useNavigate(); const qc = useQueryClient();
  const [kind, setKind] = useState(type || "movie"); const [title, setTitle] = useState(""); const [slug, setSlug] = useState(""); const [err, setErr] = useState(""); const [slugErr, setSlugErr] = useState("");
  // The slug follows the title until it is typed by hand.
  const changeTitle = (x) => { setSlug((s) => followSlug(s, title, x)); setTitle(x); };
  const create = useMutation({
    mutationFn: () => api.titles.create({ type: kind, title: title.trim(), ...(slug.trim() && { slug: slug.trim() }) }),
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ["titles"] }); navigate(`/content/${t.id}`); },
    onError: (e) => { const m = errMsg(e, CONTENT_MESSAGES); if (e.code === "SLUG_REQUIRED" || e.code === "SLUG_TAKEN") setSlugErr(m); else setErr(m); },
  });
  const submit = (e) => {
    e.preventDefault(); setErr(""); setSlugErr("");
    if (!title.trim()) return setErr("Enter a title.");
    if (slug.trim() && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug.trim())) return setSlugErr("Use lowercase English letters, numbers and dashes.");
    create.mutate();
  };
  return (
    <Dialog open onClose={onClose} title="New title" description="It is saved as a draft. Add the details next."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="new-title" loading={create.isPending}>Create draft</Button></>}>
      <form id="new-title" onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <Field label="Type" hint="Cannot be changed later.">{(p) => <Select {...p} value={kind} onChange={setKind} options={[{ value: "movie", label: "Movie" }, { value: "series", label: "Series" }]} />}</Field>
        <Field label="Title">{(p) => <Input {...p} autoFocus value={title} onChange={(e) => changeTitle(e.target.value)} />}</Field>
        <SlugField value={slug} onChange={(x) => { setSlug(x); setSlugErr(""); }} name={title} error={slugErr || undefined} placeholder="steel-city" hint="The address of the title page. Left empty, the server makes one." />
      </form>
    </Dialog>
  );
}

const STATUS_TONE = { draft: "neutral", scheduled: "info", published: "ok", unpublished: "warn" };
const RATING = Object.fromEntries(AGE_RATINGS.map((r) => [r.value, r.label.replace(/ \(.*\)$/, "")]));
const viewerUrl = (import.meta.env.VITE_VIEWER_URL ?? "").replace(/\/$/, "");
const dayMonth = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Confirmations for the row menu. Each runs the same call as the title editor's Publishing panel. */
const ACTIONS = {
  publish: { title: (t) => `Publish “${t.title}” now?`, text: "It appears in the apps right away. Anything missing is listed if it cannot be published yet.", label: "Publish now", run: (t) => api.titles.publish(t.id), done: "Published" },
  unpublish: { title: (t) => (t.status === "scheduled" ? "Cancel the schedule?" : `Unpublish “${t.title}”?`), text: "It leaves the apps until you publish it again.", label: "Unpublish", run: (t) => api.titles.unpublish(t.id), done: "Unpublished" },
  review: { title: (t) => `Submit “${t.title}” for review?`, text: "It joins the queue on the Moderation page.", label: "Submit", run: (t) => api.titles.submitReview(t.id), done: "Submitted for review" },
  delete: { title: (t) => `Delete “${t.title}”?`, text: "Its seasons, episodes and videos are removed too. This cannot be undone.", label: "Delete", danger: true, run: (t) => api.titles.remove(t.id), done: "Deleted" },
};

export default function Titles() {
  const { can } = useStaff(); const f = useFilters(); const navigate = useNavigate(); const qc = useQueryClient(); const { toast } = useToast();
  const [creating, setCreating] = useState(false); const [act, setAct] = useState(null); // { kind, title }
  const type = f.get("type");
  const query = { ...Object.fromEntries(KEYS.map((k) => [k, f.get(k)])), page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["titles", query], queryFn: () => api.titles.list(query), placeholderData: keepPreviousData });
  const list = (name) => ({ queryKey: [name, {}], queryFn: async () => asList(await api[name].list()), staleTime: 60_000 });
  const languages = useQuery(list("languages")); const categories = useQuery(list("categories")); const genres = useQuery(list("genres"));
  const items = q.data?.items ?? [];
  const filtered = KEYS.some((k) => k !== "type" && k !== "sort" && f.get(k));
  const noun = type === "movie" ? "Movies" : type === "series" ? "Series" : "Catalogue";
  const one = type === "series" ? "series" : type === "movie" ? "movie" : "title";
  const filter = (key, label, options) => <Select variant="filter" aria-label={label} prefix={label} className="[&_button]:bg-surface-2" value={f.get(key)} onChange={(v) => f.set(key, v)} options={[{ value: "", label: "All" }, ...options]} />;
  const chip = (key, label) => {
    const on = f.get(key) === "true";
    return <button type="button" aria-pressed={on} onClick={() => f.set(key, on ? "" : "true")} className={`h-9 rounded-full border px-3.5 text-xs font-medium transition-colors ${on ? "border-amber bg-amber/15 text-amber-ink" : "border-line bg-surface-2 text-muted hover:text-text"}`}>{label}</button>;
  };
  const named = (data) => (data ?? []).map((x) => ({ value: x.id, label: x.name }));
  const langName = Object.fromEntries((languages.data ?? []).map((l) => [l.code, l.name]));
  const duplicate = async (t) => {
    try { const copy = await api.titles.duplicate(t.id); qc.invalidateQueries({ queryKey: ["titles"] }); toast("Copied as a new draft"); navigate(`/content/${copy.id}`); } catch (e) { toast(errMsg(e, CONTENT_MESSAGES), "bad"); }
  };
  const menu = (t) => {
    const live = t.status === "published" || t.status === "scheduled";
    return [
      { label: can("content.edit") ? "Edit" : "View", icon: <Pencil aria-hidden />, onSelect: () => navigate(`/content/${t.id}`) },
      t.status === "published" && viewerUrl && { label: "Open on the viewer site", icon: <ExternalLink aria-hidden />, onSelect: () => window.open(`${viewerUrl}/title/${t.id}`, "_blank", "noopener") },
      can("content.edit") && { label: "Duplicate", icon: <Copy aria-hidden />, onSelect: () => duplicate(t) },
      can("content.publish") && t.status !== "published" && { label: "Publish now", icon: <Rocket aria-hidden />, onSelect: () => setAct({ kind: "publish", title: t }) },
      can("content.publish") && live && { label: t.status === "scheduled" ? "Cancel schedule" : "Unpublish", icon: <EyeOff aria-hidden />, onSelect: () => setAct({ kind: "unpublish", title: t }) },
      can("content.edit") && { label: "Submit for review", icon: <Send aria-hidden />, onSelect: () => setAct({ kind: "review", title: t }) },
      can("content.delete") && { label: "Delete", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setAct({ kind: "delete", title: t }) },
    ];
  };
  const a = act && ACTIONS[act.kind];
  return (
    <>
      <PageHead title={noun} sub={`Every ${one} in the catalogue, newest change first.`} actions={can("content.edit") && <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />New {one}</Button>} />
      <div className="mb-4 grid gap-3 rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-wrap gap-3">
          <SearchBox label="Search by title" className="sm:w-auto sm:min-w-56 sm:flex-1 [&_input]:bg-surface-2" value={f.get("search")} onChange={(v) => f.set("search", v)} />
          {!type && filter("type", "Type", [{ value: "movie", label: "Movies" }, { value: "series", label: "Series" }])}
          {filter("status", "Status", TITLE_STATUSES.map((s) => ({ value: s, label: cap(s) })))}
          {filter("accessType", "Access", ACCESS_TYPES.map(([v, label]) => ({ value: v, label })))}
          {filter("languageId", "Language", named(languages.data?.filter((l) => l.isContent)))}
          <Select variant="filter" aria-label="Sort" prefix="Sort" className="[&_button]:bg-surface-2" value={f.get("sort") || "updated"} onChange={(v) => f.set("sort", v === "updated" ? "" : v)} options={SORTS.map(([v, label]) => ({ value: v, label }))} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {filter("categoryId", "Category", named(categories.data))}
          {filter("genreId", "Genre", named(genres.data))}
          {chip("featured", "Featured")}
          {chip("comingSoon", "Coming soon")}
        </div>
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "Nothing matches", text: "Change the search or the filters." } : { title: `No ${noun.toLowerCase()} yet`, text: "Create the first one." }}>
        <Table caption={noun} tableClassName="min-w-[56rem]">
          <THead><Th>Title</Th>{type === "series" && <Th>Seasons</Th>}<Th>Status</Th><Th>Access</Th><Th>Rating</Th><Th>Languages</Th><Th>Updated</Th><Th className="w-12"><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {items.map((t) => (
              <Tr key={t.id}>
                <Td className="py-2.5">
                  <Link to={`/content/${t.id}`} className="group flex items-center gap-3">
                    {t.posterUrl || t.thumbnailUrl ? <img src={t.posterUrl || t.thumbnailUrl} alt="" className="h-16 w-11 shrink-0 rounded-md object-cover" /> : <span className="grid h-16 w-11 shrink-0 place-items-center rounded-md bg-surface-3 text-dim"><Film className="size-4" aria-hidden /></span>}
                    <span className="min-w-0">
                      <span className="block font-semibold group-hover:text-amber-ink">{t.title}</span>
                      <span className="block truncate font-mono text-[11px] text-dim">{t.slug}</span>
                      {!type && <span className="block text-[11px] text-dim">{cap(t.type)}</span>}
                    </span>
                  </Link>
                </Td>
                {type === "series" && <Td className="whitespace-nowrap text-xs font-medium">{t.seasonCount != null ? <>{plural(t.seasonCount, "season")}<span className="block text-dim">{plural(t.episodeCount ?? 0, "episode")}</span></> : <span className="text-dim">–</span>}</Td>}
                <Td><Badge tone={STATUS_TONE[t.status] ?? statusTone(t.status)}>{cap(t.status)}{t.status === "scheduled" && t.publishAt && ` · ${dayMonth(t.publishAt)}`}</Badge></Td>
                <Td>
                  <span className="flex max-w-56 flex-wrap gap-1">
                    {(t.accessTypes ?? []).map((k) => <Badge key={k} tone={k === "subscription" ? "neutral" : k === "free" ? "ok" : "neutral"} className={k === "subscription" ? "font-bold text-text" : ""}>
                      {k === "rent" ? `Rent${t.rentPrice != null ? ` ${money(t.rentPrice)}` : ""}` : k === "buy" ? `Buy${t.buyPrice != null ? ` ${money(t.buyPrice)}` : ""}` : cap(k)}
                    </Badge>)}
                  </span>
                </Td>
                <Td><span className="inline-block rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold">{RATING[t.ageRating] ?? t.ageRating}</span></Td>
                <Td className="text-muted">{(t.languages ?? []).map((c) => langName[c] ?? c).join(", ") || "–"}</Td>
                <Td className="whitespace-nowrap text-xs text-muted">{fmtDateTime(t.updatedAt)}</Td>
                <Td className="text-right"><KebabMenu label={`Actions for ${t.title}`} items={menu(t)} /></Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {creating && <NewTitle type={type} onClose={() => setCreating(false)} />}
      <ConfirmDialog open={!!act} onClose={() => setAct(null)} title={a ? a.title(act.title) : ""} description={a?.text} confirmLabel={a?.label} danger={a?.danger}
        onConfirm={async () => {
          try { await a.run(act.title); } catch (e) { throw new Error(errMsg(e, { ...CONTENT_MESSAGES, ...MODERATION_MESSAGES }), { cause: e }); }
          qc.invalidateQueries({ queryKey: ["titles"] }); if (act.kind === "review") qc.invalidateQueries({ queryKey: ["moderation"] }); toast(a.done);
        }} />
    </>
  );
}
