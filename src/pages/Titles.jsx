/** Movies and series list with the filters of CONTENT_API.md. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Film, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, Dialog, Field, Input, Notice, Select, statusTone, Table, Td, Th, THead, Tr } from "@/ui";
import { api, errMsg, fmtDate, fmtDateTime, useStaff } from "@/lib/client";
import { ACCESS_TYPES, SORTS, TITLE_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { CONTENT_MESSAGES } from "@/components/content/messages";
import { SlugField } from "@/components/SlugField";
import { followSlug } from "@/lib/rules";

const LIMIT = 20;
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

export default function Titles() {
  const { can } = useStaff(); const f = useFilters(); const [creating, setCreating] = useState(false);
  const type = f.get("type");
  const query = { ...Object.fromEntries(KEYS.map((k) => [k, f.get(k)])), page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["titles", query], queryFn: () => api.titles.list(query), placeholderData: keepPreviousData });
  const list = (name) => ({ queryKey: [name, {}], queryFn: async () => asList(await api[name].list()), staleTime: 60_000 });
  const languages = useQuery(list("languages")); const categories = useQuery(list("categories")); const genres = useQuery(list("genres"));
  const items = q.data?.items ?? [];
  const filtered = KEYS.some((k) => k !== "type" && k !== "sort" && f.get(k));
  const noun = type === "movie" ? "Movies" : type === "series" ? "Series" : "Catalogue";
  const filter = (key, label, all, options) => <Select variant="filter" aria-label={label} value={f.get(key)} onChange={(v) => f.set(key, v)} options={[{ value: "", label: all }, ...options]} />;
  const named = (data) => (data ?? []).map((x) => ({ value: x.id, label: x.name }));
  return (
    <>
      <PageHead title={noun} sub="Create, edit, schedule and publish. New titles start as drafts." actions={can("content.edit") && <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />New {type === "series" ? "series" : type === "movie" ? "movie" : "title"}</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search by title" value={f.get("search")} onChange={(v) => f.set("search", v)} />
        {filter("type", "Type", "Movies and series", [{ value: "movie", label: "Movies" }, { value: "series", label: "Series" }])}
        {filter("status", "Status", "All statuses", TITLE_STATUSES.map((s) => ({ value: s, label: cap(s) })))}
        {filter("languageId", "Language", "All languages", named(languages.data?.filter((l) => l.isContent)))}
        {filter("categoryId", "Category", "All categories", named(categories.data))}
        {filter("genreId", "Genre", "All genres", named(genres.data))}
        {filter("accessType", "Access", "Any access", ACCESS_TYPES.map(([v, label]) => ({ value: v, label })))}
        {filter("featured", "Featured", "Featured or not", [{ value: "true", label: "Featured only" }, { value: "false", label: "Not featured" }])}
        {filter("comingSoon", "Coming soon", "Released or coming", [{ value: "true", label: "Coming soon only" }, { value: "false", label: "Not coming soon" }])}
        <Select variant="filter" aria-label="Sort" prefix="Sort" value={f.get("sort") || "updated"} onChange={(v) => f.set("sort", v === "updated" ? "" : v)} options={SORTS.map(([v, label]) => ({ value: v, label }))} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "Nothing matches", text: "Change the search or the filters." } : { title: `No ${noun.toLowerCase()} yet`, text: "Create the first one." }}>
        <Table caption={noun} tableClassName="min-w-[48rem]">
          <THead><Th>Title</Th><Th>Status</Th><Th>Access</Th><Th>Rating</Th><Th>Languages</Th><Th>Updated</Th></THead>
          <tbody>
            {items.map((t) => (
              <Tr key={t.id}>
                <Td>
                  <Link to={`/content/${t.id}`} className="flex items-center gap-3 font-medium hover:text-amber-ink">
                    {t.posterUrl || t.thumbnailUrl ? <img src={t.posterUrl || t.thumbnailUrl} alt="" className="h-12 w-8 shrink-0 rounded object-cover" /> : <span className="grid h-12 w-8 shrink-0 place-items-center rounded bg-surface-3 text-dim"><Film className="size-4" aria-hidden /></span>}
                    <span className="min-w-0"><span className="block">{t.title}</span><span className="block text-xs font-normal text-dim">{[!type && cap(t.type), t.releaseYear, t.isFeatured && "featured", t.isComingSoon && "coming soon"].filter(Boolean).join(", ")}</span></span>
                  </Link>
                </Td>
                <Td><Badge tone={statusTone(t.status)}>{t.status}</Badge>{t.status === "scheduled" && t.publishAt && <span className="mt-1 block whitespace-nowrap text-xs text-dim">{fmtDateTime(t.publishAt)}</span>}</Td>
                <Td className="text-muted">{t.accessTypes?.join(", ")}</Td>
                <Td className="font-semibold">{t.ageRating}</Td>
                <Td className="text-muted">{t.languages?.join(", ")}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(t.updatedAt)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
      </QueryState>
      {creating && <NewTitle type={type} onClose={() => setCreating(false)} />}
    </>
  );
}
