/**
 * Media library: every uploaded video (with live progress and what it belongs to) and every uploaded image.
 * Videos: GET /admin/media/videos (search, status, kind). Images: GET /admin/media/images (kind).
 */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, Copy, ExternalLink, Film, ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Dialog, Field, KebabMenu, Select, Segmented, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDate, fmtDateTime, useStaff } from "@/lib/client";
import { VIDEO_STATUSES } from "@/contracts";
import { fmtDuration } from "@/lib/rules";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { isImport, useLiveVideo, VIDEO_MESSAGES, videoStatusText } from "@/components/video/shared";

const LIMIT = PAGE_SIZE;
const IMAGE_LIMIT = 18; // a grid of 6 per row
const STATUS_NAME = { awaiting_upload: "Waiting for upload", processing: "Processing", ready: "Ready", failed: "Failed" };
const STATUS_TONE = { awaiting_upload: "info", processing: "warn", ready: "ok", failed: "bad" };
const IMAGE_KINDS = [["poster", "Poster"], ["banner", "Banner"], ["thumbnail", "Thumbnail"], ["logo", "Logo"], ["photo", "Photo"]];
const kindName = Object.fromEntries(IMAGE_KINDS);
/** Tile shape per image kind in the grid. */
const TILE = { poster: "aspect-2/3", photo: "aspect-square rounded-full", banner: "aspect-video", thumbnail: "aspect-video", logo: "aspect-video" };
const copyText = async (text, toast, what) => { try { await navigator.clipboard.writeText(text); toast(`${what} copied`); } catch { toast("Could not copy", "bad"); } };

/** A thin amber bar with the percentage beside it. */
const Bar = ({ value, tone = "bg-amber" }) => (
  <span className="flex items-center gap-2.5">
    <span aria-hidden className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-3"><span className={`block h-full rounded-full ${tone} transition-[width]`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} /></span>
    <span className="text-xs font-semibold tabular-nums text-amber-ink">{Math.round(value)}%</span>
  </span>
);

function VideoRow({ item, onSettled, onDelete, canDelete }) {
  const navigate = useNavigate(); const { toast } = useToast();
  const { video, job } = useLiveVideo(item, onSettled);
  const open = async () => {
    if (video.ownerType !== "episode") return navigate(`/content/${video.ownerId}`);
    try { const e = await api.episodes.get(video.ownerId); navigate(`/content/${e.titleId}?season=${e.seasonId}&episode=${e.id}`); } catch (e) { toast(errMsg(e, VIDEO_MESSAGES), "bad"); }
  };
  const name = item.ownerTitle ?? item.ownerLabel ?? "Unknown owner";
  const uploading = job?.state === "uploading";
  const status = uploading ? "Uploading" : STATUS_NAME[video.status] ?? videoStatusText(video, job);
  const tone = uploading ? "info" : STATUS_TONE[video.status] ?? "neutral";
  return (
    <Tr>
      <Td className="py-2.5">
        <button type="button" onClick={open} className="group flex items-center gap-3 text-left">
          {item.ownerImageUrl ? <img src={item.ownerImageUrl} alt="" className="aspect-video w-20 shrink-0 rounded-md object-cover" /> : <span className="grid aspect-video w-20 shrink-0 place-items-center rounded-md bg-surface-3 text-dim"><Film className="size-4" aria-hidden /></span>}
          <span className="min-w-0"><span className="block truncate font-semibold group-hover:text-amber-ink">{name}</span><span className="block truncate text-xs text-dim">{item.ownerDetail ?? (video.originalFilename || (isImport(video.id) ? "Imported from a link" : ""))}</span></span>
        </button>
      </Td>
      <Td><Badge tone={video.purpose === "main" ? "neutral" : "neutral"} className={video.purpose === "main" ? "font-bold text-text" : ""}>{video.purpose === "main" ? "Main" : "Trailer"}</Badge></Td>
      <Td><Badge tone={tone}>{video.status === "processing" && !uploading && <Loader2 className="size-3 animate-spin" aria-hidden />}{status}</Badge></Td>
      <Td className="w-44">
        {uploading ? <Bar value={job.percent} tone="bg-info" />
          : video.status === "processing" ? <Bar value={video.encodeProgress ?? 0} />
          : video.status === "failed" ? <span className="text-xs text-bad" title={video.failureReason || undefined}>Error</span>
          : video.status === "ready" ? <span className="text-xs text-muted">100%</span>
          : <span className="text-xs text-dim">{isImport(video.id) ? "Fetching from the link" : "No file yet"}</span>}
      </Td>
      <Td className="font-semibold tabular-nums">{video.status === "ready" && video.durationSeconds ? fmtDuration(video.durationSeconds) : <span className="font-normal text-dim">–</span>}</Td>
      <Td className="whitespace-nowrap text-xs text-muted">{fmtDateTime(video.createdAt)}</Td>
      <Td className="text-right">
        <KebabMenu label={`Actions for ${name}`} items={[
          { label: "Open its title", icon: <Clapperboard aria-hidden />, onSelect: open },
          { label: "Copy video id", icon: <Copy aria-hidden />, onSelect: () => copyText(video.id, toast, "Video id") },
          canDelete && { label: "Delete video", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => onDelete({ id: video.id, name, purpose: video.purpose }) },
        ]} />
      </Td>
    </Tr>
  );
}

function Videos() {
  const f = useFilters(); const qc = useQueryClient(); const { can } = useStaff(); const { toast } = useToast();
  const [del, setDel] = useState(null);
  const query = { search: f.get("search") || undefined, status: f.get("status") || undefined, purpose: f.get("kind") || undefined, page: f.page, limit: LIMIT };
  const filtered = !!(query.search || query.status || query.purpose);
  const q = useQuery({ queryKey: ["media", query], queryFn: () => api.videos.library(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const settled = useCallback(() => qc.invalidateQueries({ queryKey: ["media"] }), [qc]);
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface p-4">
        <SearchBox label="Search by title" className="sm:w-auto sm:flex-1 [&_input]:bg-surface-2" value={f.get("search")} onChange={(v) => f.set("search", v)} />
        <Select variant="filter" aria-label="Status" prefix="Status" className="[&_button]:bg-surface-2" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All" }, ...VIDEO_STATUSES.map((s) => ({ value: s, label: STATUS_NAME[s] ?? s }))]} />
        <Select variant="filter" aria-label="Kind" prefix="Kind" className="[&_button]:bg-surface-2" value={f.get("kind")} onChange={(v) => f.set("kind", v)} options={[{ value: "", label: "All" }, { value: "main", label: "Main video" }, { value: "trailer", label: "Trailer" }]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No videos match", text: "Change the search or the filters." } : { title: "No videos yet", text: "Upload a video from a movie or an episode." }}>
        <Table caption="Videos" tableClassName="min-w-[56rem]">
          <THead><Th>Belongs to</Th><Th>Kind</Th><Th>Status</Th><Th>Progress</Th><Th>Length</Th><Th>Started</Th><Th className="w-12"><span className="sr-only">Actions</span></Th></THead>
          <tbody>{items.map((v) => <VideoRow key={v.id} item={v} onSettled={settled} onDelete={setDel} canDelete={can("content.edit")} />)}</tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={del ? `Delete the ${del.purpose === "main" ? "main video" : "trailer"} of ${del.name}?` : ""} description="The title loses this video. This cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.videos.remove(del.id); } catch (e) { throw new Error(errMsg(e, VIDEO_MESSAGES), { cause: e }); } settled(); toast("Video deleted"); }} />
    </>
  );
}

function UploadImage({ onClose, onDone }) {
  const [kind, setKind] = useState("poster"); const [url, setUrl] = useState("");
  return (
    <Dialog open onClose={onClose} title="Upload image" description="It goes into the library, ready to choose on any title."
      footer={<><Button variant="ghost" onClick={onClose}>{url ? "Close" : "Cancel"}</Button>{url && <Button onClick={() => { onDone(); onClose(); }}>Done</Button>}</>}>
      <div className="grid gap-4">
        <Field label="Kind" hint="Sets the sizes the server makes">{(p) => <Select {...p} value={kind} onChange={(k) => { setKind(k); setUrl(""); }} options={IMAGE_KINDS.map(([value, label]) => ({ value, label }))} />}</Field>
        <ImageField key={kind} variant="tile" label={kindName[kind]} kind={kind} value={url} onChange={(u) => { setUrl(u); if (u) onDone(); }} />
      </div>
    </Dialog>
  );
}

function Images() {
  const f = useFilters(); const qc = useQueryClient(); const { toast } = useToast();
  const kind = f.get("imageKind");
  const query = { kind: kind || undefined, page: f.page, limit: IMAGE_LIMIT };
  const q = useQuery({ queryKey: ["images", query], queryFn: () => api.images.list(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface p-4">
        <Select variant="filter" aria-label="Kind" prefix="Kind" className="[&_button]:bg-surface-2" value={kind} onChange={(v) => f.set("imageKind", v)} options={[{ value: "", label: "All" }, ...IMAGE_KINDS.map(([value, label]) => ({ value, label }))]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={kind ? { title: `No ${kindName[kind]?.toLowerCase()} images yet` } : { title: "No images yet", text: "Upload one, or add images on a title." }}>
        <div className="rounded-2xl border border-line bg-surface">
          <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {items.map((img) => (
              <li key={img.id} className="group relative rounded-xl border border-line-soft bg-surface-2 p-2.5 transition-colors hover:border-amber/40">
                <div className="grid aspect-square place-items-center overflow-hidden rounded-lg bg-bg/60">
                  <img src={img.url} alt={img.originalName ?? ""} loading="lazy" className={`max-h-full max-w-full object-cover ${TILE[img.kind] ?? "aspect-video"} ${img.kind === "photo" ? "w-3/4" : img.kind === "poster" ? "h-full" : "w-full"}`} />
                </div>
                <p className="mt-2 truncate font-mono text-[11px] font-semibold" title={img.originalName ?? ""}>{img.originalName || "Untitled"}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-dim"><Badge>{kindName[img.kind] ?? img.kind}</Badge>{img.originalWidth && <span className="tabular-nums">{img.originalWidth} × {img.originalHeight}</span>}</p>
                {img.createdAt && <p className="mt-1 text-[11px] text-dim">{fmtDate(img.createdAt)}</p>}
                <div className="absolute right-3 top-3 rounded-full bg-black/55 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <KebabMenu label={`Actions for ${img.originalName ?? "image"}`} className="text-white hover:text-white" items={[
                    { label: "Open full size", icon: <ExternalLink aria-hidden />, onSelect: () => window.open(img.url, "_blank", "noopener") },
                    { label: "Copy image address", icon: <Copy aria-hidden />, onSelect: () => copyText(img.url, toast, "Image address") },
                  ]} />
                </div>
              </li>
            ))}
          </ul>
          <Pager footer page={f.page} limit={IMAGE_LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </div>
      </QueryState>
      {f.get("upload") === "1" && <UploadImage onClose={() => f.set("upload", "")} onDone={() => qc.invalidateQueries({ queryKey: ["images"] })} />}
    </>
  );
}

export default function Media() {
  const f = useFilters(); const { can } = useStaff();
  const tab = f.get("tab") === "images" ? "images" : "videos";
  return (
    <>
      <PageHead title="Media library"
        sub={tab === "images" ? "Posters, banners, episode thumbnails, logos and cast photos across the catalogue." : "Every uploaded video. Open its movie or episode to replace it, add subtitles or set markers."}
        actions={tab === "images" && can("content.edit") && <Button onClick={() => f.set("upload", "1")}><Upload className="size-4" aria-hidden />Upload image</Button>} />
      <Segmented label="Media" className="mb-4" value={tab} onChange={(v) => f.setMany({ tab: v === "videos" ? "" : v, search: "", status: "", kind: "", imageKind: "", page: "" })}
        options={[{ value: "videos", label: <span className="inline-flex items-center gap-1.5"><Film className="size-3.5" aria-hidden />Videos</span> }, { value: "images", label: <span className="inline-flex items-center gap-1.5"><ImageIcon className="size-3.5" aria-hidden />Images</span> }]} />
      {tab === "images" ? <Images /> : <Videos />}
    </>
  );
}
