/** Seasons and episodes of a series: add, edit, reorder, publish, schedule, unpublish, delete. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, statusTone, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { fmtDuration } from "@/lib/rules";
import { QueryState } from "@/components/list";
import { Card } from "@/components/ui";
import { CONTENT_MESSAGES } from "./messages";
import { PublishDialog } from "./Publishing";
import { EpisodeDialog } from "./EpisodeDialog";
import { SeasonDialog } from "./SeasonDialog";
import { episodesQuery, seasonLabel, seasonsQuery } from "./series";

const fail = (e) => { throw new Error(errMsg(e, CONTENT_MESSAGES), { cause: e }); };

function Episodes({ season, refreshSeasons }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const q = useQuery(episodesQuery(season.id));
  const items = q.data ?? [];
  const [edit, setEdit] = useState(undefined); const [publish, setPublish] = useState(null); const [confirm, setConfirm] = useState(null);
  // ?episode=<id> (from the media library) opens that episode once the list is there.
  const [sp, setSp] = useSearchParams();
  const linked = items.find((e) => e.id === sp.get("episode"));
  const open = edit !== undefined ? edit : linked;
  const closeDialog = () => { setEdit(undefined); if (sp.has("episode")) setSp({}, { replace: true }); refresh(); };
  const refresh = () => { qc.invalidateQueries({ queryKey: ["episodes", season.id] }); refreshSeasons(); };
  const reorder = useMutation({
    mutationFn: (next) => api.episodes.reorder(season.id, next.map((e) => e.id)),
    onMutate: (next) => qc.setQueryData(["episodes", season.id], next),
    onError: (e) => toast(errMsg(e, CONTENT_MESSAGES), "bad"),
    onSettled: refresh,
  });
  const move = (i, by) => { const next = [...items]; [next[i], next[i + by]] = [next[i + by], next[i]]; reorder.mutate(next); };
  const canPublish = can("content.publish"), canEdit = can("content.edit");
  const unpublishing = confirm?.kind === "unpublish";
  return (
    <div className="grid gap-3">
      {canEdit && <Button size="sm" variant="secondary" className="justify-self-start" onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />Add episode</Button>}
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No episodes yet", text: "Add the first episode of this season." }}>
        <ul aria-label={`Episodes of ${seasonLabel(season)}`} className="divide-y divide-line-soft rounded-xl border border-line">
          {items.map((e, i) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
              <div className="flex items-center gap-1">
                <span className="w-6 text-sm tabular-nums">{e.episodeNumber}</span>
                {canEdit && <>
                  <Button size="sm" variant="ghost" className="px-1" aria-label={`Move ${e.title} up`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                  <Button size="sm" variant="ghost" className="px-1" aria-label={`Move ${e.title} down`} disabled={i === items.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                </>}
              </div>
              <div className="min-w-40 flex-1">
                <p className="text-sm font-medium">{e.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-dim">
                  <Badge tone={statusTone(e.status)}>{e.status}</Badge>
                  {e.status === "scheduled" && e.publishAt && <span>{fmtDateTime(e.publishAt)}</span>}
                  {e.durationSeconds ? <span>{fmtDuration(e.durationSeconds)}</span> : null}
                  {e.isFree && <span>free preview</span>}
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-1.5">
                <Button size="sm" variant="secondary" aria-label={`${canEdit ? "Edit" : "View"} ${e.title}`} onClick={() => setEdit(e)}>{canEdit ? "Edit" : "View"}</Button>
                {canPublish && e.status !== "published" && <Button size="sm" variant="secondary" aria-label={`Publish ${e.title}`} onClick={() => setPublish({ episode: e })}>Publish</Button>}
                {canPublish && e.status !== "published" && <Button size="sm" variant="ghost" aria-label={`Schedule ${e.title}`} onClick={() => setPublish({ episode: e, schedule: true })}>Schedule</Button>}
                {canPublish && (e.status === "published" || e.status === "scheduled") && <Button size="sm" variant="ghost" aria-label={`Unpublish ${e.title}`} onClick={() => setConfirm({ episode: e, kind: "unpublish" })}>Unpublish</Button>}
                {can("content.delete") && <Button size="sm" variant="danger" aria-label={`Delete ${e.title}`} onClick={() => setConfirm({ episode: e, kind: "delete" })}>Delete</Button>}
              </div>
            </li>
          ))}
        </ul>
      </QueryState>
      {open !== undefined && <EpisodeDialog seasonId={season.id} episode={open} onSaved={refresh} onClose={closeDialog} />}
      {publish && <PublishDialog title={`${publish.schedule ? "Schedule" : "Publish"} episode ${publish.episode.episodeNumber}`} schedule={publish.schedule} onClose={() => setPublish(null)}
        onConfirm={async (at) => { await api.episodes.publish(publish.episode.id, at); toast(at ? "Episode scheduled" : "Episode published"); refresh(); }} />}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} danger confirmLabel={unpublishing ? "Unpublish" : "Delete"}
        title={confirm ? `${unpublishing ? "Unpublish" : "Delete"} “${confirm.episode.title}”?` : ""}
        description={unpublishing ? "It leaves the apps until you publish it again." : "The episode and its video are removed. This cannot be undone."}
        onConfirm={async () => {
          await (unpublishing ? api.episodes.unpublish(confirm.episode.id) : api.episodes.remove(confirm.episode.id)).catch(fail);
          toast(unpublishing ? "Episode unpublished" : "Episode deleted"); refresh();
        }} />
    </div>
  );
}

export function Seasons({ titleId }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const q = useQuery(seasonsQuery(titleId));
  const seasons = q.data ?? [];
  const [sp] = useSearchParams();
  const [picked, setPicked] = useState(() => sp.get("season")); const [edit, setEdit] = useState(undefined); const [publish, setPublish] = useState(null); const [del, setDel] = useState(null);
  const season = seasons.find((s) => s.id === picked) ?? seasons[0];
  const refresh = () => qc.invalidateQueries({ queryKey: ["seasons", titleId] });
  return (
    <Card title="Seasons and episodes" actions={can("content.edit") && <Button size="sm" onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />Add season</Button>}>
      <QueryState query={q} isEmpty={!seasons.length} empty={{ title: "No seasons yet", text: "Add a season, then its episodes." }}>
        <div role="tablist" aria-label="Seasons" className="mb-4 flex flex-wrap gap-2">
          {seasons.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === season?.id} onClick={() => setPicked(s.id)}
              className={`min-h-9 rounded-full border px-4 py-1 text-sm font-medium ${s.id === season?.id ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text"}`}>{seasonLabel(s)} <span className="text-xs text-dim">{s.publishedEpisodeCount}/{s.episodeCount} live</span></button>
          ))}
        </div>
        {season && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2">
              {can("content.publish") && <Button size="sm" onClick={() => setPublish({})}>Publish whole season</Button>}
              {can("content.publish") && <Button size="sm" variant="secondary" onClick={() => setPublish({ schedule: true })}>Schedule whole season</Button>}
              {can("content.edit") && <Button size="sm" variant="secondary" onClick={() => setEdit(season)}>Edit season</Button>}
              {can("content.delete") && <Button size="sm" variant="danger" onClick={() => setDel(season)}>Delete season</Button>}
            </div>
            <Episodes key={season.id} season={season} refreshSeasons={refresh} />
          </div>
        )}
      </QueryState>
      {edit !== undefined && <SeasonDialog titleId={titleId} season={edit} onSaved={(d) => { setPicked(d.id); refresh(); }} onClose={() => setEdit(undefined)} />}
      {publish && season && <PublishDialog title={`${publish.schedule ? "Schedule" : "Publish"} ${seasonLabel(season)}`} description="Every draft and unpublished episode in it goes live together." schedule={publish.schedule} onClose={() => setPublish(null)}
        onConfirm={async (at) => { const d = await api.seasons.publish(season.id, at); toast(`${d?.count ?? "All"} episodes ${at ? "scheduled" : "published"}`); qc.invalidateQueries({ queryKey: ["episodes", season.id] }); refresh(); }} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={del ? `Delete ${seasonLabel(del)}?` : ""} description="Its episodes and videos are deleted too. This cannot be undone." confirmLabel="Delete season" danger
        onConfirm={async () => { await api.seasons.remove(del.id).catch(fail); setPicked(null); toast("Season deleted"); refresh(); }} />
    </Card>
  );
}
