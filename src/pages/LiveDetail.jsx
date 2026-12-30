/** One live event (/admin/live/{id}): details, encoder status, preview, recording and the broadcaster's settings. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Notice, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { alwaysReady, channelLabel, clock, LIVE_ACCESS, LIVE_REASON_MAX, LIVE_TONE, liveActions, liveProviderName, liveReasonProblem, liveStatusLabel, needsPrepare } from "@/lib/liveForm";
import { AGE_RATINGS } from "@/contracts";
import { Card, PageHead } from "@/components/ui";
import { QueryState } from "@/components/list";
import { LiveDialog } from "@/components/live/LiveDialog";
import { Ingest } from "@/components/live/Ingest";
import { PreviewCard } from "@/components/live/Preview";
import { isLiveNotConnected, liveRetry, LiveNotConnected } from "@/components/live/NotConnected";
import { LIVE_MESSAGES } from "@/components/live/messages";

const Facts = ({ rows }) => <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words">{v || <span className="text-dim">—</span>}</dd></div>)}</dl>;
const END_REASON = { stopped: "Stopped by staff", no_video: "Ended automatically: no video for 30 minutes", cancelled: "Called off" };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Event({ event, refetching, onRefresh, notConnected }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const navigate = useNavigate();
  const manage = can("live.manage");
  const [edit, setEdit] = useState(false); const [dialog, setDialog] = useState(null);
  const acts = liveActions(event); const provider = event.provider ?? {};
  const connected = provider.inputState === "connected";
  const gcp = liveProviderName(event) === "gcp"; const channel = channelLabel(provider.channelState);
  const keep = (saved) => { const next = { ...saved }; delete next.remindersSent; qc.setQueryData(["live", "one", event.id], (old) => ({ ...old, ...next })); };
  const refresh = () => qc.invalidateQueries({ queryKey: ["live", "list"] });
  /** Runs an action; on failure the page is reloaded (the state may have changed) and the message is shown in the dialog. */
  const run = async (call, done) => {
    let saved;
    try { saved = await call(); } catch (e) { qc.invalidateQueries({ queryKey: ["live"] }); throw new Error(errMsg(e, LIVE_MESSAGES), { cause: e }); }
    refresh();
    if (saved?.id) keep(saved);
    toast(typeof done === "function" ? done(saved) : done);
  };
  /** The optional reason is checked before anything is sent, so a too-long one does not reload the page. */
  const withReason = (call, done) => (r) => { const bad = liveReasonProblem(r); if (bad) throw new Error(bad); return run(() => call(r || undefined), done); };
  const btn = (type, label, variant = "secondary") => <Button variant={variant} disabled={notConnected} onClick={() => setDialog(type)}>{label}</Button>;
  const ended = event.status === "ended" || event.status === "cancelled";
  return (
    <>
      <PageHead title={event.title} sub={`${liveStatusLabel(event.status)} · ${event.status === "live" && event.startedAt ? `started ${fmtDateTime(event.startedAt)}` : `starts ${fmtDateTime(event.scheduledAt)}`}`}
        actions={manage && <>
          {acts.edit && <Button variant="secondary" disabled={notConnected} onClick={() => setEdit(true)}>Edit</Button>}
          {needsPrepare(event) && btn("prepare", "Prepare stream")}
          {alwaysReady(event) && <span className="text-sm text-muted">No preparation needed, always ready</span>}
          {acts.start && btn("start", "Start", "primary")}
          {acts.stop && btn("stop", "Stop", "danger")}
          {acts.resetKey && btn("reset", "Reset stream key")}
          {acts.cancel && btn("cancel", "Cancel event", "danger")}
          {acts.remove && btn("delete", "Delete", "danger")}
        </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {notConnected && <LiveNotConnected />}
        {event.status === "live" && !connected && <Notice tone="warn" title="No video is arriving">The event is live but the encoder is not sending video. Viewers see that it is starting soon. A live event with no video for 30 minutes ends by itself.</Notice>}
        {event.status === "cancelled" && <Notice tone="warn" title="This event was cancelled">{event.endReason || "It is no longer shown in the apps and its stream key stopped working."}</Notice>}
        {event.status === "ended" && <Notice tone="info" title="This event has ended">{END_REASON[event.endReason] ?? event.endReason ?? (event.endedAt ? `Ended ${fmtDateTime(event.endedAt)}.` : "")}</Notice>}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <Card title="Details" actions={<Badge tone={LIVE_TONE[event.status] ?? "neutral"}>{liveStatusLabel(event.status)}</Badge>}>
            <Facts rows={[
              ["Starts", fmtDateTime(event.scheduledAt)], ["Started", fmtDateTime(event.startedAt)], ["Ended", fmtDateTime(event.endedAt)],
              ["Creator", event.creator?.name], ["Age rating", AGE_RATINGS.find((a) => a.value === event.ageRating)?.label ?? event.ageRating],
              ["Who can watch", LIVE_ACCESS.find(([v]) => v === event.access)?.[1]], ["In the apps", event.isPublished ? "Yes" : "No, staff-only rehearsal"],
              ["Replay", event.replayEnabled ? "Kept after the event" : "Not kept"], ["Reminders set", event.stats?.reminders ?? 0], ["Viewers", event.stats?.uniqueViewers ?? 0],
              ["About", event.description && <span className="whitespace-pre-wrap">{event.description}</span>],
            ]} />
            {(event.posterUrl || event.bannerUrl) && (
              <div className="mt-4 flex flex-wrap gap-3">
                {event.posterUrl && <img src={event.posterUrl} alt="Poster" className="h-28 rounded-md bg-surface-3 object-cover" />}
                {event.bannerUrl && <img src={event.bannerUrl} alt="Banner" className="h-28 rounded-md bg-surface-3 object-cover" />}
              </div>
            )}
          </Card>
          <div className="grid content-start gap-4">
            <Card title="Encoder" actions={!ended && <Button variant="ghost" size="sm" loading={refetching} onClick={onRefresh}><RefreshCw className="size-4" aria-hidden />Check now</Button>}>
              <Facts rows={[
                ...(channel ? [["Channel", <Badge key="c" tone={channel === "Ready" ? "ok" : channel === "Starting" ? "info" : "neutral"}>{channel}</Badge>]] : []),
                ["Encoder", <Badge key="s" tone={connected ? "ok" : "neutral"}>{connected ? "Connected: video is arriving" : ended ? "Not connected" : "Waiting for encoder"}</Badge>],
                ["Last checked", fmtDateTime(provider.checkedAt)],
              ]} />
              {needsPrepare(event) && <p className="mt-3 text-sm text-muted">{channel === "Ready" ? "The channel is prepared. It is billed until the event is stopped or cancelled." : channel === "Starting" ? "The channel is starting. It takes 1 to 3 minutes to become ready." : "Press Prepare stream about 10 minutes before the event so the channel is ready on time."}</p>}
              {alwaysReady(event) && <p className="mt-3 text-sm text-muted">No preparation needed, always ready.</p>}
              {!ended && <p className="mt-3 text-xs text-dim">Checked about every 15 seconds while this page is open.</p>}
            </Card>
            <Card title="Preview"><PreviewCard preview={event.preview} onRefresh={onRefresh} /></Card>
            <Card title="Recording">
              {provider.recording
                ? <Facts rows={[["Video ID", <code key="v" className="text-xs">{provider.recording.videoId}</code>], ["Length", provider.recording.seconds != null ? clock(provider.recording.seconds) : "Still processing"]]} />
                : <p className="text-sm text-muted">{!event.replayEnabled ? "Replay is off for this event." : ended ? "The recording appears here once the video service has finished it, usually within minutes." : "The recording appears after the event ends."}</p>}
            </Card>
          </div>
        </div>
        {manage && !ended && <Ingest ingest={event.ingest} />}
      </div>

      {edit && <LiveDialog event={event} onClose={() => setEdit(false)} onSaved={(saved) => saved && keep(saved)} />}
      <ConfirmDialog open={dialog === "prepare"} onClose={() => setDialog(null)} title="Prepare the stream?" confirmLabel="Prepare stream"
        description="The channel starts now and is billed until you press Stop or Cancel."
        onConfirm={() => run(() => api.live.prepare(event.id), "Preparing the stream. It is ready in 1 to 3 minutes.")}>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>It takes 1 to 3 minutes for the channel to become ready.</li>
          <li>Best pressed about 10 minutes before the event starts.</li>
          <li>A prepared event that never starts is stopped automatically after 3 hours.</li>
        </ul>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "start"} onClose={() => setDialog(null)} title="Start this event now?" confirmLabel="Start"
        description={`${connected ? "Viewers can watch as soon as the video arrives." : "No video is arriving from the encoder yet. You can still start: viewers see that the event is starting in a moment."} Everyone who tapped Remind me gets a notification.${gcp ? ' Start prepares the channel if it is not ready yet, so viewers may see "starting in a moment" for a few minutes.' : ""}`}
        onConfirm={() => run(() => api.live.start(event.id), (s) => (s?.remindersSent ? `Event is live. ${plural(s.remindersSent, "reminder", "reminders")} sent.` : "Event is live"))} />
      <ConfirmDialog open={dialog === "stop"} onClose={() => setDialog(null)} title="Stop this event?" confirmLabel="Stop event" danger optionalReason reasonLabel="Reason (optional, kept for moderation)" reasonMaxLength={LIVE_REASON_MAX}
        description="The broadcast ends for everyone watching. This cannot be undone. If replay is on, the recording appears once the video service has finished it."
        onConfirm={withReason((reason) => api.live.stop(event.id, reason), "Event stopped")} />
      <ConfirmDialog open={dialog === "cancel"} onClose={() => setDialog(null)} title="Cancel this event?" confirmLabel="Cancel event" danger optionalReason reasonLabel="Reason (optional)" reasonMaxLength={LIVE_REASON_MAX}
        description="The event leaves the apps and its stream key stops working. This cannot be undone."
        onConfirm={withReason((reason) => api.live.cancel(event.id, reason), "Event cancelled")} />
      <ConfirmDialog open={dialog === "reset"} onClose={() => setDialog(null)} title="Reset the stream key?" confirmLabel="Reset key" danger
        description="A new stream key is made. The old key stops working straight away, so give the new one to the broadcaster before they go live."
        onConfirm={() => run(() => api.live.resetStreamKey(event.id), "Stream key reset")} />
      <ConfirmDialog open={dialog === "delete"} onClose={() => setDialog(null)} title="Delete this event?" confirmLabel="Delete" danger
        description="The event is removed from the dashboard and the apps. Recordings stay in the video service. This cannot be undone."
        onConfirm={async () => { await run(() => api.live.remove(event.id), "Event deleted"); qc.removeQueries({ queryKey: ["live", "one", event.id] }); navigate("/live", { replace: true }); }} />
    </>
  );
}

export default function LiveDetail() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ["live", "one", id], queryFn: () => api.live.get(id), retry: liveRetry,
    // The video service is asked at most every 15 seconds, so polling faster only repeats the same answer.
    refetchInterval: (query) => (isLiveNotConnected(query.state.error) ? 30_000 : ["scheduled", "live"].includes(query.state.data?.status) ? 15_000 : false),
  });
  return (
    <>
      <Link to="/live" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Live events</Link>
      {isLiveNotConnected(q.error) && !q.data ? <LiveNotConnected /> : <QueryState query={{ ...q, isError: q.isError && !(q.data && isLiveNotConnected(q.error)) }}>{q.data && <Event key={q.data.id} event={q.data} refetching={q.isFetching} onRefresh={() => q.refetch()} notConnected={isLiveNotConnected(q.error)} />}</QueryState>}
    </>
  );
}
