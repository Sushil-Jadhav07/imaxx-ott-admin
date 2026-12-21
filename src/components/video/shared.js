/** Hooks and wording shared by the video panel and the media library. */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { api } from "@/lib/client";
import { subscribeUploads, uploadsSnapshot } from "@/lib/uploads";

export const VIDEO_MESSAGES = {
  VIDEO_PROVIDER_ERROR: "The video service returned an error. Try again.",
  VIDEO_NOT_CONFIGURED: "Video hosting isn't set up on the server yet.",
  VIDEO_IN_USE: "This is the live video of a published title. Upload a replacement (it swaps in when ready) or unpublish first.",
  VIDEO_NOT_READY: "The video is still processing.",
  VIDEO_NOT_FOUND: "This video no longer exists. Reload the page.",
  VIDEO_FAILED: "This video failed to process. Upload it again.",
  UPLOAD_NOT_PENDING: "The file has already arrived; there is nothing left to upload.",
  SERIES_MAIN_VIDEO: "A series has no main video. Add videos to its episodes.",
  INVALID_MARKERS: "The server rejected the markers: check the order and that they are within the video length.",
  INVALID_SUBTITLES: "That is not a valid .vtt or .srt subtitle file.",
  SUBTITLE_NOT_FOUND: "These subtitles no longer exist.",
  FILE_TOO_LARGE: "The subtitle file is over 2 MB.",
};

export const VIDEO_STATUS_LABEL = { awaiting_upload: "waiting for file", processing: "processing", ready: "ready", failed: "failed" };

/*
 * Videos imported from a link in this browser. The video object does not say how a file is arriving, and without this
 * an import that has not arrived yet would look like an upload waiting for the admin to pick the file again.
 */
const IMPORTS_KEY = "imaxx-admin-imports";
const storedImports = () => { try { const v = JSON.parse(localStorage.getItem(IMPORTS_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
let imports = null;
export const isImport = (id) => (imports ??= storedImports()).includes(id);
export function markImport(id) {
  imports = [id, ...(imports ?? storedImports()).filter((x) => x !== id)].slice(0, 100);
  try { localStorage.setItem(IMPORTS_KEY, JSON.stringify(imports)); } catch { /* storage blocked: this tab only */ }
}

/** The words on the status chip. */
export const videoStatusText = (video, job) =>
  job?.state === "uploading" ? "uploading"
    : video.status === "awaiting_upload" && isImport(video.id) ? "importing"
    : (VIDEO_STATUS_LABEL[video.status] ?? video.status);

export const useUploadJob = (videoId) => useSyncExternalStore(subscribeUploads, () => uploadsSnapshot().get(videoId));

/**
 * One video, re-read every 5 s while it is encoding or being imported (the server asks the video host on each read).
 * onSettled runs when it turns ready or failed.
 */
export function useLiveVideo(initial, onSettled) {
  const job = useUploadJob(initial.id);
  const settled = (s) => s === "ready" || s === "failed";
  const q = useQuery({
    queryKey: ["video", initial.id],
    queryFn: () => api.videos.get(initial.id),
    // Read once even while it waits for a file: the list may not know yet that the file arrived.
    enabled: !settled(initial.status) && job?.state !== "uploading",
    refetchInterval: (query) => {
      const status = query.state.data?.status ?? initial.status;
      return !settled(status) && (status === "processing" || job?.state === "done" || isImport(initial.id)) ? 5000 : false;
    },
  });
  const video = !settled(initial.status) && q.data ? q.data : initial;
  const last = useRef(video.status);
  useEffect(() => {
    if (last.current === video.status) return;
    last.current = video.status;
    if (settled(video.status)) onSettled?.(video);
  }, [video, onSettled]);
  return { video, job, pollError: q.error };
}
