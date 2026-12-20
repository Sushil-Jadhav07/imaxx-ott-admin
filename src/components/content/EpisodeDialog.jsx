import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Switch, Textarea, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { changedFields } from "@/lib/rules";
import { ImageField } from "@/components/ImageField";
import { VideoPanel } from "@/components/video/VideoPanel";
import { CONTENT_MESSAGES } from "./messages";
import { whole } from "./series";

const toForm = (e) => ({
  title: e?.title ?? "", episodeNumber: e?.episodeNumber != null ? String(e.episodeNumber) : "", synopsis: e?.synopsis ?? "",
  durationMinutes: e?.durationSeconds ? String(Math.round(e.durationSeconds / 60)) : "", thumbnailUrl: e?.thumbnailUrl ?? "",
  releaseDate: (e?.releaseDate ?? "").slice(0, 10), isFree: !!e?.isFree,
});
const toBody = (f) => ({
  title: f.title.trim(), ...(f.episodeNumber !== "" && { episodeNumber: Number(f.episodeNumber) }), synopsis: f.synopsis.trim() || null,
  durationSeconds: f.durationMinutes === "" ? null : Math.round(Number(f.durationMinutes) * 60), thumbnailUrl: f.thumbnailUrl || null,
  releaseDate: f.releaseDate || null, isFree: f.isFree,
});

/** A new episode keeps the dialog open after saving, so its video can be uploaded straight away. */
export function EpisodeDialog({ seasonId, episode: opened, onClose, onSaved }) {
  const { toast } = useToast(); const { can } = useStaff();
  const [episode, setEpisode] = useState(opened); const [v, setV] = useState(() => toForm(opened)); const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const readOnly = !can("content.edit");
  const save = useMutation({
    mutationFn: async () => {
      if (!episode) return api.episodes.create(seasonId, Object.fromEntries(Object.entries(toBody(v)).filter(([, x]) => x !== null)));
      const changes = changedFields(toBody(toForm(episode)), toBody(v));
      return Object.keys(changes).length ? api.episodes.update(episode.id, changes) : episode;
    },
    onSuccess: (d) => { toast(episode ? "Episode saved" : "Episode added. Now upload its video."); onSaved(); if (episode) onClose(); else { setEpisode(d); setV(toForm(d)); } },
    onError: (e) => setErr(errMsg(e, CONTENT_MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (!v.title.trim()) return setErr("Enter the episode title.");
    if (!whole(v.episodeNumber)) return setErr("The episode number must be a whole number.");
    if (v.durationMinutes && !(Number(v.durationMinutes) > 0)) return setErr("Enter the length in minutes.");
    save.mutate();
  };
  return (
    <Dialog open onClose={onClose} title={episode ? `Episode ${episode.episodeNumber}: ${episode.title}` : "Add episode"} className="w-[min(44rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Close</Button>{!readOnly && <Button type="submit" form="episode-form" loading={save.isPending}>{episode ? "Save episode" : "Add episode"}</Button>}</>}>
      <div className="grid gap-5">
        <form id="episode-form" onSubmit={submit} noValidate className="grid gap-4">
          {err && <Notice tone="bad">{err}</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2">{(p) => <Input {...p} autoFocus disabled={readOnly} value={v.title} onChange={(e) => set("title")(e.target.value)} />}</Field>
            <Field label="Episode number" hint={episode ? undefined : "Empty = next number"}>{(p) => <Input {...p} inputMode="numeric" disabled={readOnly} value={v.episodeNumber} onChange={(e) => set("episodeNumber")(e.target.value)} />}</Field>
            <Field label="Length (minutes)">{(p) => <Input {...p} inputMode="decimal" disabled={readOnly} value={v.durationMinutes} onChange={(e) => set("durationMinutes")(e.target.value)} />}</Field>
            <Field label="Release date">{(p) => <Input {...p} type="date" disabled={readOnly} value={v.releaseDate} onChange={(e) => set("releaseDate")(e.target.value)} />}</Field>
            <div className="self-end pb-1"><Switch label="Free preview" description="Watchable without paying" disabled={readOnly} checked={v.isFree} onChange={set("isFree")} /></div>
            <Field label="Synopsis" className="sm:col-span-2">{(p) => <Textarea {...p} disabled={readOnly} value={v.synopsis} onChange={(e) => set("synopsis")(e.target.value)} />}</Field>
          </div>
          <ImageField label="Thumbnail" kind="thumbnail" disabled={readOnly} value={v.thumbnailUrl} onChange={set("thumbnailUrl")} />
        </form>
        {episode ? <VideoPanel ownerType="episode" ownerId={episode.id} heading="Episode video" onReady={onSaved} /> : <p className="text-sm text-muted">Add the episode first, then upload its video here.</p>}
      </div>
    </Dialog>
  );
}
