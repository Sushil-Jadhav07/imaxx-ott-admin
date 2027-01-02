/** The titles of a curated / Top 10 row, or the banners of a hero row. The order shown is the order saved. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Spinner, statusTone, Switch, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { bannersBody, rowEntries } from "@/lib/homeForm";
import { splitIssues } from "@/lib/rules";
import { ROW_ITEM_LIMIT } from "@/contracts";
import { FilterInput } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { MoveButtons, moved } from "@/components/MoveButtons";
import { HOME_MESSAGES } from "./messages";

function TitlePicker({ chosen, onPick }) {
  const [search, setSearch] = useState("");
  const query = { search, limit: 8 };
  const q = useQuery({ queryKey: ["titles", query], queryFn: () => api.titles.list(query), enabled: search.length > 0 });
  const found = (q.data?.items ?? []).filter((t) => !chosen.includes(t.id));
  return (
    <div className="grid gap-2">
      <FilterInput className="max-w-sm" aria-label="Find a title to add" placeholder="Find a movie or series to add…" value={search} onChange={setSearch} />
      {search && q.isFetching && <Spinner />}
      {search && q.isError && <p role="alert" className="text-sm text-bad">{errMsg(q.error)}</p>}
      {search && q.data && (found.length
        ? <ul className="flex flex-wrap gap-2">{found.map((t) => <li key={t.id}><Button size="sm" variant="secondary" onClick={() => { onPick(t); setSearch(""); }}><Plus className="size-4" aria-hidden />{t.title} <span className="font-normal text-muted">({t.type}, {t.status})</span></Button></li>)}</ul>
        : <p className="text-sm text-muted">No other title matches “{search}”.</p>)}
    </div>
  );
}

export function RowContentDialog({ row, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const banners = row.type === "hero_banner";
  const limit = ROW_ITEM_LIMIT[row.type];
  const noun = banners ? "banner" : "title";
  const [initial] = useState(() => rowEntries(row));
  const [entries, setEntries] = useState(initial);
  const [problems, setProblems] = useState({ fields: {}, notice: "" });
  const [confirm, setConfirm] = useState(false);
  const removed = initial.filter((a) => !entries.some((b) => b.titleId === a.titleId)).length;
  const save = useMutation({
    mutationFn: () => (banners ? api.home.setBanners(row.id, bannersBody(entries)) : api.home.setItems(row.id, entries.map((e) => e.titleId))),
    onMutate: () => setProblems({ fields: {}, notice: "" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["home"] }); toast("Saved"); onClose(); },
    onError: (e) => {
      const { fields, rest } = splitIssues(e.details, (path) => (/^banners\.\d+\.(imageUrl|mobileImageUrl|headline|ctaLabel)$/.test(path) ? path : null));
      setProblems({ fields, notice: rest.join(" · ") || (Object.keys(fields).length ? "Check the marked fields." : errMsg(e, HOME_MESSAGES)) });
    },
  });
  const set = (i, patch) => setEntries((list) => list.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const add = (t) => setEntries((list) => [...list, { titleId: t.id, title: t.title, type: t.type, status: t.status, image: t.posterUrl || t.thumbnailUrl, imageUrl: "", headline: "", ctaLabel: "", mobileImageUrl: "", playTrailer: false }]);
  const change = (next) => { setEntries(next); setProblems({ fields: {}, notice: "" }); };
  const heading = row.title || (banners ? "Hero banner" : "Row");
  return (
    <>
      <Dialog open onClose={onClose} title={`${banners ? "Banners" : "Titles"}: ${heading}`} description={`Up to ${limit}. Titles that are not published stay here but are hidden in the apps.`} className="w-[min(46rem,calc(100vw-2rem))]"
        footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={() => (removed ? setConfirm(true) : save.mutate())}>Save {noun}s</Button></>}>
        <div className="grid gap-4">
          {problems.notice && <Notice tone="bad">{problems.notice}</Notice>}
          {entries.length === 0 && <p className="text-sm text-muted">No {noun}s in this row yet.</p>}
          <ol className="grid gap-3">
            {entries.map((x, i) => (
              <li key={x.titleId} className="grid gap-3 rounded-lg border border-line p-3">
                <div className="flex items-center gap-3">
                  <span className="w-5 shrink-0 text-sm tabular-nums text-dim">{i + 1}</span>
                  {x.image && <img src={x.image} alt="" className="h-12 w-8 shrink-0 rounded object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{x.title}</p>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs text-dim">{x.type}<Badge tone={statusTone(x.status)}>{x.status}</Badge>{x.status !== "published" && "hidden in apps"}</span>
                  </div>
                  <MoveButtons name={x.title} index={i} count={entries.length} onMove={(by) => change(moved(entries, i, by))} />
                  <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Remove ${x.title}`} onClick={() => change(entries.filter((_, n) => n !== i))}><Trash2 className="size-4" aria-hidden /></Button>
                </div>
                {banners && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Headline (optional)" error={problems.fields[`banners.${i}.headline`]}>{(p) => <Input {...p} maxLength={120} value={x.headline} onChange={(e) => set(i, { headline: e.target.value })} />}</Field>
                    <Field label="Button label (optional)" error={problems.fields[`banners.${i}.ctaLabel`]}>{(p) => <Input {...p} maxLength={40} value={x.ctaLabel} onChange={(e) => set(i, { ctaLabel: e.target.value })} />}</Field>
                    <div className="grid gap-1 sm:col-span-2">
                      <ImageField label={`Custom wide image for ${x.title} (optional)`} kind="banner" value={x.imageUrl} onChange={(imageUrl) => set(i, { imageUrl })} hint="16:9. Without one, the title's banner is used." />
                      {problems.fields[`banners.${i}.imageUrl`] && <p role="alert" className="text-xs text-bad">{problems.fields[`banners.${i}.imageUrl`]}</p>}
                    </div>
                    <div className="grid gap-1 sm:col-span-2">
                      <ImageField label={`Phone image for ${x.title} (optional)`} kind="banner_mobile" value={x.mobileImageUrl} onChange={(mobileImageUrl) => set(i, { mobileImageUrl })} hint="4:5 portrait, for phones. Without one, the wide image is used." />
                      {problems.fields[`banners.${i}.mobileImageUrl`] && <p role="alert" className="text-xs text-bad">{problems.fields[`banners.${i}.mobileImageUrl`]}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <Switch label="Play the trailer behind the picture" description="Only when the title has a ready trailer" checked={x.playTrailer} onChange={(playTrailer) => set(i, { playTrailer })} />
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {entries.length < limit
            ? <TitlePicker chosen={entries.map((e) => e.titleId)} onPick={add} />
            : <p className="text-sm text-muted">This row is full.</p>}
        </div>
      </Dialog>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title={`Remove ${removed} ${noun}${removed > 1 ? "s" : ""} from this row?`} description="The movies and series themselves are not deleted." confirmLabel="Remove and save" danger
        onConfirm={async () => { try { await save.mutateAsync(); } catch (e) { throw new Error(errMsg(e, HOME_MESSAGES), { cause: e }); } }} />
    </>
  );
}
