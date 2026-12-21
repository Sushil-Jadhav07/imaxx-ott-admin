/** The videos of one owner and purpose (movie main, trailer, episode), with upload, import from a link and replace. */
import { useIsMutating, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, Upload } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { ApiClientError } from "@/api-client";
import { Button, Notice, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { startUpload } from "@/lib/uploads";
import { asList, QueryState } from "@/components/list";
import { ImportDialog } from "./ImportDialog";
import { VideoCard } from "./VideoCard";
import { markImport, VIDEO_MESSAGES } from "./shared";

export const videosQuery = (ownerType, ownerId) => ({
  queryKey: ["videos", ownerType, ownerId],
  queryFn: async () => asList(await (ownerType === "episode" ? api.videos.forEpisode(ownerId) : api.videos.forTitle(ownerId))),
});

const EXPORT_NOTE = "Export as MP4 (H.264), 1080p, about 8-10 Mbps (HandBrake preset Fast 1080p30). For full movies, share a Dropbox link set to 'anyone with the link' and use Import from link.";

/** movie: the owner is a movie, so a link can be imported as its main video or its trailer. */
export function VideoPanel({ ownerType, ownerId, purpose = "main", movie = false, heading, onReady }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const picker = useRef(null);
  const [linking, setLinking] = useState(false);
  const importing = useIsMutating({ mutationKey: ["import-video", ownerId] }) > 0;
  const q = useQuery(videosQuery(ownerType, ownerId));
  const [busy, setBusy] = useState(false); const [failure, setFailure] = useState(null);
  const all = (q.data ?? []).filter((v) => ownerType === "episode" || v.purpose === purpose);
  const items = [...all].sort((a, b) => Number(!!b.isCurrent) - Number(!!a.isCurrent));
  const current = items.find((v) => v.isCurrent);

  const changed = useCallback(() => { qc.invalidateQueries({ queryKey: ["videos", ownerType, ownerId] }); qc.invalidateQueries({ queryKey: ["media"] }); qc.invalidateQueries({ queryKey: ["video"] }); onReady?.(); }, [qc, ownerType, ownerId, onReady]);

  /** Every attempt can be repeated: a failed one keeps the file and offers "Try again". */
  const attempt = async (run) => {
    setFailure(null); setBusy(true);
    try { await run(); } catch (e) { setFailure({ text: errMsg(e, VIDEO_MESSAGES), retry: () => attempt(run) }); } finally { setBusy(false); changed(); }
  };
  const checked = (signature) => {
    if (!signature?.endpoint || !signature?.headers) throw new ApiClientError(200, "UNEXPECTED_RESPONSE", "The server did not send upload permission in the documented shape.");
    return signature;
  };
  const start = (file) => attempt(async () => {
    const d = await (ownerType === "episode" ? api.videos.startForEpisode(ownerId, file.name) : api.videos.startForTitle(ownerId, purpose, file.name));
    await startUpload(d.video.id, file, checked(d.upload));
  });
  const resume = (video, file) => attempt(async () => {
    const d = await api.videos.resume(video.id);
    await startUpload(video.id, file, checked(d?.upload ?? d));
  });
  const pick = () => picker.current?.click();
  /** The import response is not documented: take the video's id if it has one, else find the new one in a fresh list. */
  const imported = async (data) => {
    const video = data?.video ?? data;
    if (video?.id) markImport(video.id);
    else if (q.data) {
      const known = new Set(q.data.map((v) => v.id));
      const list = await qc.fetchQuery({ ...videosQuery(ownerType, ownerId), staleTime: 0 }).catch(() => []);
      list.filter((v) => !known.has(v.id) && v.status === "awaiting_upload").forEach((v) => markImport(v.id));
    }
    toast("Import started. It also shows in the Media library.");
    changed();
  };

  return (
    <section aria-label={heading} className="grid gap-3">
      <h3 className="text-sm font-semibold">{heading}</h3>
      {failure && <Notice tone="bad" title={failure.text}><Button size="sm" variant="secondary" className="mt-1" onClick={failure.retry}>Try again</Button></Notice>}
      <QueryState query={q}>
        {items.length > 0 && (
          <ul className="grid gap-3">
            {items.map((v) => <VideoCard key={v.id} video={v} withMarkers={purpose === "main"} onChanged={changed} onResume={resume} onPickAgain={pick}
              note={v.isCurrent ? "Current video" : current ? "Replacement: the current video stays live until this one is ready." : null} />)}
          </ul>
        )}
      </QueryState>
      {can("content.edit") && (
        <>
          <input ref={picker} type="file" accept="video/*,.mkv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) start(f); }} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={current ? "secondary" : "primary"} loading={busy} onClick={pick}><Upload className="size-4" aria-hidden />{current ? "Replace video" : "Upload video"}</Button>
            <Button size="sm" variant="secondary" loading={importing} onClick={() => setLinking(true)}><Link2 className="size-4" aria-hidden />Import from link</Button>
          </div>
          {current && <p className="text-xs text-dim">A replacement swaps in only when it is ready, so viewers are not interrupted.</p>}
          {/* Once per card: a movie's trailer panel sits right under its main panel. */}
          {!(movie && purpose === "trailer") && <p className="text-xs text-dim">{EXPORT_NOTE}</p>}
          {linking && <ImportDialog ownerType={ownerType} ownerId={ownerId} purpose={purpose} chooseMain={movie} onImported={imported} onClose={() => setLinking(false)} />}
        </>
      )}
    </section>
  );
}
