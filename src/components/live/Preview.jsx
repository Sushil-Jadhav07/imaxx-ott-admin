/** Staff preview of a live event (signed HLS link, valid for 1 hour): the live video, or the recording after the event. */
import { useEffect, useRef, useState } from "react";
import { Button, ErrorState } from "@/ui";
import { fmtDateTime } from "@/lib/client";

export function LivePreview({ preview, onExpired }) {
  const ref = useRef(null); const [failed, setFailed] = useState(false); const url = preview?.hlsUrl;
  useEffect(() => {
    const video = ref.current; if (!video || !url) return;
    setFailed(false);
    let hls; let gone = false;
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      const bad = () => setFailed(true);
      video.addEventListener("error", bad); video.src = url;
      return () => video.removeEventListener("error", bad);
    }
    import("hls.js").then(({ default: Hls }) => {
      if (gone) return;
      if (!Hls.isSupported()) return setFailed(true);
      hls = new Hls({ liveDurationInfinity: true });
      hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) setFailed(true); });
      hls.loadSource(url); hls.attachMedia(video);
    }, () => setFailed(true));
    return () => { gone = true; hls?.destroy(); };
  }, [url]);
  return (
    <div className="grid gap-2">
      <video ref={ref} controls playsInline muted className="aspect-video w-full rounded-lg bg-black" />
      {failed && <ErrorState title="Nothing to play yet" message="The stream may not have started, or the link may have expired." onRetry={onExpired} />}
      <p className="text-xs text-dim">Staff-only link{preview?.expiresAt ? `, valid until ${fmtDateTime(preview.expiresAt)}` : ""}. <a href={url} target="_blank" rel="noreferrer" className="text-amber-ink hover:underline">Open the link</a></p>
    </div>
  );
}

/** Loads the player only when asked, so opening the page does not pull the video library. */
export function PreviewCard({ preview, onRefresh }) {
  const [on, setOn] = useState(false);
  if (!preview) return <p className="text-sm text-muted">No preview is available for this event yet.</p>;
  return on ? <LivePreview preview={preview} onExpired={onRefresh} /> : <Button variant="secondary" onClick={() => setOn(true)}>Play preview</Button>;
}
