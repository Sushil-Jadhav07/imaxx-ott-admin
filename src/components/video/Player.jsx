/** Preview of the encoded video: native HLS where the browser has it, hls.js elsewhere. */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ErrorState, Skeleton } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { VIDEO_MESSAGES } from "./shared";

export function Player({ videoId, videoRef }) {
  // The signed link lasts an hour: get a new one before that, or as soon as playback fails.
  const q = useQuery({ queryKey: ["preview", videoId], queryFn: () => api.videos.preview(videoId), staleTime: 50 * 60e3, refetchInterval: 55 * 60e3 });
  const [failed, setFailed] = useState(false); const retriedAt = useRef(0);
  const { data, refetch } = q;

  useEffect(() => {
    const video = videoRef.current; if (!video || !data?.hlsUrl) return;
    let hls; let gone = false; const at = video.currentTime;
    const resume = () => { if (at) video.currentTime = at; };
    const broke = () => {
      if (Date.now() - retriedAt.current > 30_000) { retriedAt.current = Date.now(); refetch(); } else setFailed(true);
    };
    video.addEventListener("loadedmetadata", resume, { once: true });
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.addEventListener("error", broke);
      video.src = data.hlsUrl;
    } else {
      import("hls.js").then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) return setFailed(true);
        hls = new Hls();
        hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) broke(); });
        hls.loadSource(data.hlsUrl);
        hls.attachMedia(video);
      }, () => setFailed(true));
    }
    return () => { gone = true; video.removeEventListener("error", broke); video.removeEventListener("loadedmetadata", resume); hls?.destroy(); };
  }, [data, refetch, videoRef]);

  if (q.isPending) return <Skeleton className="aspect-video w-full" />;
  if (q.isError && !data) return <ErrorState title="Preview not available" message={errMsg(q.error, VIDEO_MESSAGES)} onRetry={() => refetch()} />;
  return (
    <div className="grid gap-2">
      <video ref={videoRef} controls playsInline poster={data?.thumbnailUrl ?? undefined} className="aspect-video w-full rounded-lg bg-black" />
      {failed && <ErrorState title="The video could not be played" message="The preview link may have expired." onRetry={() => { setFailed(false); retriedAt.current = 0; refetch(); }} />}
    </div>
  );
}
