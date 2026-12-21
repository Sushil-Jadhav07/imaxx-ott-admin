/** One video: progress, details, preview, markers, subtitles, delete. */
import { Play, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Badge, Button, ConfirmDialog, Notice, statusTone, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { fmtDuration } from "@/lib/rules";
import { cancelUpload, heldFile } from "@/lib/uploads";
import { Markers } from "./Markers";
import { Player } from "./Player";
import { Subtitles } from "./Subtitles";
import { isImport, useLiveVideo, VIDEO_MESSAGES, videoStatusText } from "./shared";

export function Progress({ label, value }) {
  return (
    <div className="grid gap-1">
      <p className="flex justify-between text-xs text-muted"><span>{label}</span><span className="tabular-nums">{value}%</span></p>
      <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-amber transition-all" style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function Details({ title, children }) {
  return <details className="rounded-lg border border-line"><summary className="cursor-pointer px-3 py-2 text-sm font-medium">{title}</summary><div className="border-t border-line-soft p-3">{children}</div></details>;
}

/** onResume(video, file?) continues a stopped upload; onRetryNew() starts a fresh upload. */
export function VideoCard({ video: initial, note, withMarkers, onChanged, onResume, onPickAgain }) {
  const { can } = useStaff(); const { toast } = useToast();
  const { video, job, pollError } = useLiveVideo(initial, onChanged);
  const [preview, setPreview] = useState(false); const [del, setDel] = useState(false); const player = useRef(null); const picker = useRef(null);
  const readOnly = !can("content.edit");
  const uploading = job?.state === "uploading";
  const imported = isImport(video.id);
  const importing = imported && video.status === "awaiting_upload";
  const waiting = video.status === "awaiting_upload" && !importing && !uploading && job?.state !== "done";
  const audio = video.audioTracks?.map((a) => a.name || a.language).join(", ");
  const retry = () => { const file = heldFile(video.id); if (file) onResume(video, file); else picker.current?.click(); };

  return (
    <li className="grid gap-3 rounded-xl border border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="truncate text-sm font-medium">{video.originalFilename || (imported ? "Imported from a link" : "Video")}</p>{note && <p className="text-xs text-dim">{note}</p>}</div>
        <Badge tone={statusTone(video.status)}>{videoStatusText(video, job)}</Badge>
      </div>

      {uploading && <><Progress label="Uploading" value={job.percent} /><p className="text-xs text-dim">You can move around the dashboard. Do not close this tab.</p><Button size="sm" variant="ghost" className="justify-self-start" onClick={() => cancelUpload(video.id)}><X className="size-4" aria-hidden />Cancel upload</Button></>}
      {job?.state === "error" && video.status === "awaiting_upload" && <Notice tone="bad">{job.error}</Notice>}
      {video.status === "processing" && <Progress label="Processing" value={video.encodeProgress ?? 0} />}
      {video.status === "awaiting_upload" && job?.state === "done" && <p className="text-xs text-muted">The file has arrived. Waiting for processing to start…</p>}
      {importing && <p className="text-xs text-muted">The server is fetching the file from the link. This can take a while for a full movie.</p>}
      {pollError && <p role="alert" className="text-xs text-bad">Could not check the progress: {errMsg(pollError, VIDEO_MESSAGES)}</p>}
      {waiting && job?.state !== "error" && <p className="text-xs text-muted">The file has not arrived. Choose the same file to continue the upload.</p>}
      {waiting && !readOnly && (
        <>
          <input ref={picker} type="file" accept="video/*,.mkv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onResume(video, f); }} />
          <Button size="sm" variant="secondary" className="justify-self-start" onClick={retry}><Upload className="size-4" aria-hidden />{job?.state === "error" ? "Try again" : "Resume upload"}</Button>
        </>
      )}
      {video.status === "failed" && <><Notice tone="bad" title="Processing failed">{video.failureReason || "No reason was given."}</Notice>{!readOnly && onPickAgain && <Button size="sm" className="justify-self-start" onClick={onPickAgain}><Upload className="size-4" aria-hidden />Upload again</Button>}</>}

      {video.status === "ready" && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
          <dt className="text-dim">Length</dt><dd>{fmtDuration(video.durationSeconds)}</dd>
          <dt className="text-dim">Sizes</dt><dd>{video.resolutions?.join(", ") || "none"}</dd>
          <dt className="text-dim">Audio</dt><dd>{audio || "none"}</dd>
        </dl>
      )}
      {video.status === "ready" && (preview ? <Player videoId={video.id} videoRef={player} /> : <Button size="sm" variant="secondary" className="justify-self-start" onClick={() => setPreview(true)}><Play className="size-4" aria-hidden />Preview</Button>)}
      {video.status === "ready" && withMarkers && <Details title="Skip intro and credits"><Markers video={video} videoRef={player} playerOpen={preview} disabled={readOnly} onSaved={onChanged} /></Details>}
      {(video.status === "ready" || video.status === "processing") && <Details title={`Subtitles (${video.subtitles?.length ?? 0})`}><Subtitles video={video} disabled={readOnly} onSaved={onChanged} /></Details>}
      {can("content.delete") && <Button size="sm" variant="danger" className="justify-self-start" onClick={() => setDel(true)}><Trash2 className="size-4" aria-hidden />Delete video</Button>}
      <ConfirmDialog open={del} onClose={() => setDel(false)} danger confirmLabel="Delete video" title="Delete this video?" description="It is removed from the video host too. This cannot be undone."
        onConfirm={async () => {
          await api.videos.remove(video.id).catch((e) => { throw new Error(errMsg(e, VIDEO_MESSAGES), { cause: e }); });
          cancelUpload(video.id); toast("Video deleted"); onChanged();
        }} />
    </li>
  );
}
