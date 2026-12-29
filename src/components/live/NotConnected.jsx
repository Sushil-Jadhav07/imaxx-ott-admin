/** Shown while the server answers LIVE_NOT_CONFIGURED (503): live streaming is not connected to the video service yet. */
import { Notice } from "@/ui";

export const isLiveNotConnected = (error) => error?.code === "LIVE_NOT_CONFIGURED";
/** Retry once on server errors, but not when the answer is "not connected": it will not change by asking again. */
export const liveRetry = (n, e) => !isLiveNotConnected(e) && n < 1 && (e?.status === 0 || e?.status >= 500);

export function LiveNotConnected({ className }) {
  return (
    <Notice tone="warn" title="Live streaming is not connected yet" className={className}>
      Scheduling and controlling events turns on once the server is connected to the live video service. Every action stays off until then. This page checks again by itself.
    </Notice>
  );
}
