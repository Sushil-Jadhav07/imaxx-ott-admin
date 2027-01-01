/** Edit one movie or series. Fields are exactly the "Create / edit body" of CONTENT_API.md. */
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, ErrorState, Field, Input, Notice, Select, Skeleton, Switch, Textarea, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { ACCESS_TYPES, AGE_RATINGS, CONTENT_WARNINGS } from "@/contracts";
import { formErrors, patchBody, toForm } from "@/lib/titleForm";
import { missingForPublish } from "@/lib/rules";
import { Card, PageHead } from "@/components/ui";
import { asList } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { ChipPicker } from "@/components/content/ChipPicker";
import { Credits } from "@/components/content/Credits";
import { CONTENT_MESSAGES } from "@/components/content/messages";
import { PublishPanel } from "@/components/content/PublishPanel";
import { Seasons } from "@/components/content/Seasons";
import { episodesQuery, seasonsQuery } from "@/components/content/series";
import { VideoPanel, videosQuery } from "@/components/video/VideoPanel";
import { SlugField } from "@/components/SlugField";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** New server data replaces the fields the admin has not touched; their edits stay. */
const merge = (old, fresh) => {
  if (!old) return { base: fresh, form: fresh };
  return { base: fresh, form: Object.fromEntries(Object.keys(fresh).map((k) => [k, same(old.form[k], old.base[k]) ? fresh[k] : old.form[k]])) };
};

/** For a series: how many episodes are published or scheduled. undefined while unknown. */
function useLiveEpisodes(title) {
  const series = title?.type === "series";
  const seasons = useQuery({ ...seasonsQuery(title?.id), enabled: series });
  const published = (seasons.data ?? []).reduce((n, s) => n + (s.publishedEpisodeCount ?? 0), 0);
  // Scheduled episodes count too, and the season summary only counts published ones.
  const lists = useQueries({ queries: series && !published ? (seasons.data ?? []).map((s) => episodesQuery(s.id)) : [] });
  if (!series || !seasons.data) return undefined;
  if (published) return published;
  if (lists.some((l) => !l.data)) return undefined;
  return lists.flatMap((l) => l.data).filter((e) => e.status === "published" || e.status === "scheduled").length;
}

export default function TitleEditorRoute() {
  const { id } = useParams();
  return <TitleEditor key={id} id={id} />;
}

function TitleEditor({ id }) {
  const qc = useQueryClient(); const { toast } = useToast(); const { can } = useStaff();
  const q = useQuery({ queryKey: ["title", id], queryFn: () => api.titles.get(id) });
  const list = (name) => ({ queryKey: [name, {}], queryFn: async () => asList(await api[name].list()), staleTime: 60_000 });
  const languages = useQuery(list("languages")); const categories = useQuery(list("categories")); const genres = useQuery(list("genres"));
  const liveEpisodes = useLiveEpisodes(q.data);
  const videos = useQuery({ ...videosQuery("title", id), enabled: q.data?.type === "movie" });
  // A ready video can fill in the length of the title.
  const reloadTitle = useCallback(() => qc.invalidateQueries({ queryKey: ["title", id] }), [qc, id]);
  const [state, setState] = useState(null); const [errors, setErrors] = useState({}); const [err, setErr] = useState("");

  useEffect(() => { if (q.data) setState((old) => merge(old, toForm(q.data))); }, [q.data]);
  const dirty = !!state && !same(state.base, state.form);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const refresh = () => { qc.invalidateQueries({ queryKey: ["title", id] }); qc.invalidateQueries({ queryKey: ["titles"] }); };
  const save = useMutation({
    mutationFn: (changes) => api.titles.update(id, changes),
    onSuccess: (t) => { qc.setQueryData(["title", id], t); setState({ base: toForm(t), form: toForm(t) }); qc.invalidateQueries({ queryKey: ["titles"] }); toast("Saved"); },
    onError: (e) => setErr(errMsg(e, CONTENT_MESSAGES)),
  });

  if (q.isError && !q.data) return <ErrorState message={errMsg(q.error, CONTENT_MESSAGES)} onRetry={() => q.refetch()} />;
  if (!q.data || !state) return <div aria-busy="true" aria-label="Loading"><Skeleton className="h-10 w-72" /><Skeleton className="mt-4 h-96" /></div>;

  const t = q.data; const f = state.form; const readOnly = !can("content.edit");
  const set = (k) => (v) => setState((s) => ({ ...s, form: { ...s.form, [k]: v } }));
  const discard = () => { setErrors({}); setErr(""); setState((s) => ({ base: s.base, form: s.base })); };
  const submit = (e) => {
    e.preventDefault(); setErr("");
    const bad = formErrors(f, t.type); setErrors(bad);
    if (Object.keys(bad).length) return setErr("Fix the highlighted fields.");
    const changes = patchBody(state.base, f, t.type);
    if (!Object.keys(changes).length) return discard();
    save.mutate(changes);
  };
  const text = (k, label, { hint, wide, type, inputMode } = {}) => (
    <Field label={label} error={errors[k]} hint={hint} className={wide ? "sm:col-span-2" : undefined}>{(p) => <Input {...p} disabled={readOnly} type={type} inputMode={inputMode} value={f[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>
  );
  const area = (k, label, className, wide = true) => (
    <Field label={label} className={wide ? "sm:col-span-2" : undefined}>{(p) => <Textarea {...p} disabled={readOnly} className={className} value={f[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>
  );
  /** Active items, plus inactive ones already chosen so they can be removed. */
  const options = (data, chosen, keep = () => true) => (data ?? []).filter((x) => chosen.includes(x.id) || (x.isActive !== false && keep(x))).map((x) => ({ value: x.id, label: x.isActive === false ? `${x.name} (inactive)` : x.name }));
  const chips = (k, label, data, empty, keep) => <ChipPicker label={label} disabled={readOnly} value={f[k]} onChange={set(k)} options={options(data, f[k], keep)} empty={empty} />;
  const image = (k, label, kind) => <ImageField label={label} kind={kind} disabled={readOnly} value={f[k]} onChange={set(k)} />;
  const rent = f.accessTypes.includes("rent"), buy = f.accessTypes.includes("buy");
  const listError = genres.error || categories.error || languages.error;
  const hasReadyVideo = videos.data?.some((v) => v.purpose === "main" && v.status === "ready");

  return (
    <>
      <Link to={`/content?type=${t.type}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />{t.type === "movie" ? "Movies" : "Series"}</Link>
      <PageHead title={t.title} sub={t.type === "movie" ? "Movie" : "Series"} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid min-w-0 gap-4">
          <form onSubmit={submit} noValidate className="grid gap-4">
            {err && <Notice tone="bad">{err}</Notice>}
            <Card title="Basics">
              <div className="grid gap-4 sm:grid-cols-2">
                {text("title", "Title", { wide: true })}
                <SlugField value={f.slug} onChange={set("slug")} name={f.title} error={errors.slug} disabled={readOnly} placeholder={state.base.slug || "steel-city"}
                  hint="The address of the title page. Changing it breaks old links. Empty keeps the current one." />
                <Field label="Age rating">{(p) => <Select {...p} disabled={readOnly} value={f.ageRating} onChange={set("ageRating")} options={AGE_RATINGS} />}</Field>
                {text("releaseYear", "Release year", { inputMode: "numeric" })}
                {text("releaseDate", "Release date", { type: "date" })}
                {t.type === "movie" && text("durationMinutes", "Length (minutes)", { inputMode: "decimal" })}
                <Field label="Original language">{(p) => <Select {...p} disabled={readOnly} value={f.originalLanguageId} onChange={set("originalLanguageId")} options={[{ value: "", label: "Not set" }, ...options(languages.data, [f.originalLanguageId], (l) => l.isContent)]} />}</Field>
                {area("shortSynopsis", "Short synopsis", "min-h-16")}
                {area("synopsis", "Synopsis", "min-h-32")}
                <div className="sm:col-span-2"><ChipPicker label="Content warnings" disabled={readOnly} value={f.contentWarnings} onChange={set("contentWarnings")} options={CONTENT_WARNINGS.map(([value, label]) => ({ value, label }))} /></div>
                <Switch label="Featured" disabled={readOnly} checked={f.isFeatured} onChange={set("isFeatured")} />
                <Switch label="Coming soon" disabled={readOnly} checked={f.isComingSoon} onChange={set("isComingSoon")} />
              </div>
            </Card>
            <Card title="Access and pricing">
              <div className="grid gap-4">
                <ChipPicker label="How viewers can watch" disabled={readOnly} error={errors.accessTypes} hint="Free cannot be combined with anything else." value={f.accessTypes} onChange={set("accessTypes")} options={ACCESS_TYPES.map(([value, label]) => ({ value, label }))} />
                {(rent || buy) && <div className="grid gap-4 sm:grid-cols-3">
                  {rent && text("rentPrice", "Rent price (₹)", { inputMode: "decimal" })}
                  {rent && text("rentWindowHours", "Rent window (hours)", { inputMode: "numeric", hint: "1 to 720" })}
                  {buy && text("buyPrice", "Buy price (₹)", { inputMode: "decimal" })}
                </div>}
                <Switch label="Downloads allowed" disabled={readOnly} checked={f.downloadsAllowed} onChange={set("downloadsAllowed")} />
                {f.downloadsAllowed && <div className="sm:max-w-60">{text("downloadExpiryDays", "Downloads expire after (days)", { inputMode: "numeric", hint: "1 to 30" })}</div>}
              </div>
            </Card>
            <Card title="Tags">
              <div className="grid gap-4">
                {listError && <Notice tone="bad">Some lists could not be loaded: {errMsg(listError)}</Notice>}
                {chips("genreIds", "Genres", genres.data, "No genres. Add them under Genres.")}
                {chips("categoryIds", "Categories", categories.data, "No categories. Add them under Categories.")}
                {chips("languageIds", "Content languages", languages.data, "No content languages.", (l) => l.isContent)}
                {chips("audioLanguageIds", "Audio languages", languages.data, "No audio languages.", (l) => l.isAudio)}
              </div>
            </Card>
            <Card title="Images">
              <div className="grid gap-5 lg:grid-cols-2">{image("posterUrl", "Poster (2:3)", "poster")}{image("bannerUrl", "Banner (16:9)", "banner")}{image("thumbnailUrl", "Thumbnail (16:9)", "thumbnail")}{image("logoUrl", "Title logo (transparent PNG)", "logo")}</div>
            </Card>
            <Card title="Cast and crew"><Credits disabled={readOnly} value={f.credits} onChange={set("credits")} /></Card>
            <Card title="Search engines">
              <div className="grid gap-4">
                {text("metaTitle", "Page title")}
                {area("metaDescription", "Page description", "min-h-16", false)}
              </div>
            </Card>
            {!readOnly && dirty && (
              <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-amber/50 bg-bg/95 p-3 backdrop-blur">
                <p className="mr-auto text-sm text-muted">Unsaved changes</p>
                <Button variant="ghost" onClick={discard}>Discard changes</Button>
                <Button type="submit" loading={save.isPending}>Save changes</Button>
              </div>
            )}
          </form>
          {t.type === "series" && <Seasons titleId={t.id} />}
        </div>
        <div className="grid min-w-0 gap-4 max-xl:order-first">
          <PublishPanel title={t} missing={missingForPublish(t, { liveEpisodes, hasReadyVideo })} dirty={dirty} refresh={refresh} />
          <Card title="Videos">
            <div className="grid gap-6">
              {t.type === "movie" && <VideoPanel ownerType="title" ownerId={t.id} purpose="main" movie heading="Movie" onReady={reloadTitle} />}
              <VideoPanel ownerType="title" ownerId={t.id} purpose="trailer" movie={t.type === "movie"} heading="Trailer" />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
