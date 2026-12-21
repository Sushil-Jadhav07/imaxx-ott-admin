/**
 * Video uploads (tus, straight to the video host). Kept outside React so an upload carries on
 * while the admin moves around the dashboard. Files never pass through our API.
 */
const jobs = new Map(); // videoId -> { videoId, fileName, percent, state: "uploading" | "done" | "error", error }
const handles = new Map(); // videoId -> { upload, file, signature }
const listeners = new Set();
let snapshot = new Map();

const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
const busy = () => [...jobs.values()].some((j) => j.state === "uploading");

function emit(videoId, patch) {
  if (patch === null) jobs.delete(videoId); else jobs.set(videoId, { ...jobs.get(videoId), videoId, ...patch });
  snapshot = new Map(jobs);
  if (typeof window !== "undefined") window[busy() ? "addEventListener" : "removeEventListener"]("beforeunload", warn);
  listeners.forEach((fn) => fn());
}

export const subscribeUploads = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const uploadsSnapshot = () => snapshot;

/** Starts, or continues, the upload of `file` for one video with a signature from the API. */
export async function startUpload(videoId, file, signature) {
  const tus = await import("tus-js-client");
  handles.get(videoId)?.upload.abort().catch(() => {});
  const upload = new tus.Upload(file, {
    endpoint: signature.endpoint,
    headers: signature.headers,
    metadata: { filetype: file.type || signature.metadata?.filetype || "video/mp4", title: signature.metadata?.title ?? file.name },
    // One request per 50 MB: a dropped connection repeats at most that much, and the retries start again after every chunk that arrives.
    chunkSize: 50 * 1024 * 1024,
    retryDelays: [0, 3000, 5000, 10000, 20000],
    // The video id is part of the key: the same file sent to another video must not resume into this one.
    fingerprint: async () => ["imaxx", videoId, file.name, file.size, file.lastModified].join("-"),
    removeFingerprintOnSuccess: true,
    onProgress: (sent, total) => emit(videoId, { percent: total ? Math.floor((sent / total) * 100) : 0 }),
    onSuccess: () => { handles.delete(videoId); emit(videoId, { state: "done", percent: 100, error: "" }); },
    onError: (error) => emit(videoId, { state: "error", error: navigator.onLine === false ? "You are offline. The upload continues when the connection is back." : `The upload stopped (${error?.originalResponse?.getStatus?.() ?? "network problem"}). Try again to continue from where it stopped.` }),
  });
  handles.set(videoId, { upload, file, signature });
  emit(videoId, { fileName: file.name, percent: jobs.get(videoId)?.percent ?? 0, state: "uploading", error: "" });
  const previous = await upload.findPreviousUploads();
  if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
  upload.start();
}

/** The file of a stopped upload is still in memory (no page reload in between). */
export const heldFile = (videoId) => handles.get(videoId)?.file;

export function cancelUpload(videoId) {
  handles.get(videoId)?.upload.abort().catch(() => {});
  handles.delete(videoId);
  emit(videoId, null);
}

export const cancelAllUploads = () => [...jobs.keys()].forEach(cancelUpload);

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    for (const j of jobs.values()) {
      const h = handles.get(j.videoId);
      if (j.state === "error" && h) startUpload(j.videoId, h.file, h.signature);
    }
  });
}
