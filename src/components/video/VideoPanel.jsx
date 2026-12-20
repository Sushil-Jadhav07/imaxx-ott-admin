/** The videos of one owner and purpose (movie main, trailer, episode), with upload and replace. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { ApiClientError } from "@/api-client";
import { Button, Notice } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { startUpload } from "@/lib/uploads";
import { asList, QueryState } from "@/components/list";
import { VideoCard } from "./VideoCard";
import { VIDEO_MESSAGES } from "./shared";

export const videosQuery = (ownerType, ownerId) => ({
  queryKey: ["videos", ownerType, ownerId],
  queryFn: async () => asList(await (ownerType === "episode" ? api.videos.forEpisode(ownerId) : api.videos.forTitle(ownerId))),
});

export function VideoPanel({ ownerType, ownerId, purpose = "main", heading, onReady }) {
  const { can } = useStaff(); const qc = useQueryClient(); const picker = useRef(null);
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
          <Button size="sm" variant={current ? "secondary" : "primary"} className="justify-self-start" loading={busy} onClick={pick}><Upload className="size-4" aria-hidden />{current ? "Replace video" : "Upload video"}</Button>
          {current && <p className="text-xs text-dim">A replacement swaps in only when it is ready, so viewers are not interrupted.</p>}
        </>
      )}
    </section>
  );
}
