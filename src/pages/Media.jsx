/** Media library and upload queue: every video, with progress and a link to what it belongs to. */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, Select, statusTone, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime } from "@/lib/client";
import { VIDEO_STATUSES } from "@/contracts";
import { fmtDuration } from "@/lib/rules";
import { PageHead } from "@/components/ui";
import { Pager, QueryState, useFilters } from "@/components/list";
import { Progress } from "@/components/video/VideoCard";
import { isImport, useLiveVideo, VIDEO_MESSAGES, VIDEO_STATUS_LABEL, videoStatusText } from "@/components/video/shared";

const LIMIT = 20;

function Row({ item, onSettled }) {
  const navigate = useNavigate(); const { toast } = useToast();
  const { video, job } = useLiveVideo(item, onSettled);
  const open = async () => {
    if (video.ownerType !== "episode") return navigate(`/content/${video.ownerId}`);
    try { const e = await api.episodes.get(video.ownerId); navigate(`/content/${e.titleId}?season=${e.seasonId}&episode=${e.id}`); } catch (e) { toast(errMsg(e, VIDEO_MESSAGES), "bad"); }
  };
  const label = item.ownerLabel ?? "Unknown owner";
  return (
    <Tr>
      <Td><p className="font-medium">{label}</p><p className="max-w-64 truncate text-xs text-dim">{video.originalFilename || (isImport(video.id) ? "Imported from a link" : "")}</p></Td>
      <Td className="text-muted">{video.purpose}{video.isCurrent ? ", current" : ""}</Td>
      <Td><Badge tone={statusTone(video.status)}>{videoStatusText(video, job)}</Badge></Td>
      <Td className="w-56">
        {job?.state === "uploading" ? <Progress label="Uploading" value={job.percent} />
          : video.status === "processing" ? <Progress label="Processing" value={video.encodeProgress ?? 0} />
          : video.status === "failed" ? <span className="text-xs text-bad">{video.failureReason || "Processing failed"}</span>
          : <span className="text-muted">{video.status === "ready" ? fmtDuration(video.durationSeconds) : isImport(video.id) ? "Fetching from the link" : "No file yet"}</span>}
      </Td>
      <Td className="whitespace-nowrap text-muted">{fmtDateTime(video.createdAt)}</Td>
      <Td className="text-right"><Button size="sm" variant="secondary" aria-label={`Open ${label}`} onClick={open}>Open</Button></Td>
    </Tr>
  );
}

export default function Media() {
  const f = useFilters(); const qc = useQueryClient();
  const status = f.get("status");
  const query = { status, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["media", query], queryFn: () => api.videos.library(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const settled = useCallback(() => qc.invalidateQueries({ queryKey: ["media"] }), [qc]);
  return (
    <>
      <PageHead title="Media library" sub="Every uploaded video. Open its movie or episode to replace it, add subtitles or set markers." />
      <div className="mb-4">
        <Select variant="filter" aria-label="Status" value={status} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All statuses" }, ...VIDEO_STATUSES.map((s) => ({ value: s, label: VIDEO_STATUS_LABEL[s] ?? s }))]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={status ? { title: "Nothing with this status" } : { title: "No videos yet", text: "Upload a video from a movie or an episode." }}>
        <Table caption="Videos" tableClassName="min-w-[52rem]">
          <THead><Th>Belongs to</Th><Th>Kind</Th><Th>Status</Th><Th>Progress</Th><Th>Started</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>{items.map((v) => <Row key={v.id} item={v} onSettled={settled} />)}</tbody>
        </Table>
        <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
      </QueryState>
    </>
  );
}
