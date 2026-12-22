import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Button, ConfirmDialog, statusTone, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { Card } from "@/components/ui";
import { MODERATION_MESSAGES } from "@/components/community/messages";
import { SUBMIT_NOTE_MAX } from "@/lib/communityForm";
import { CONTENT_MESSAGES } from "./messages";
import { Missing, PublishDialog, Ready } from "./Publishing";

const viewerUrl = (import.meta.env.VITE_VIEWER_URL ?? "").replace(/\/$/, "");

/** missing: computed from the loaded title (and its videos / episodes). dirty: unsaved edits block publishing. */
export function PublishPanel({ title, missing, dirty, refresh }) {
  const { can } = useStaff(); const navigate = useNavigate(); const qc = useQueryClient(); const { toast } = useToast();
  const [dialog, setDialog] = useState(null); const [busy, setBusy] = useState(false);
  const { status } = title;
  const live = status === "published" || status === "scheduled";
  const fail = (e) => { throw new Error(errMsg(e, CONTENT_MESSAGES), { cause: e }); };
  const duplicate = async () => {
    setBusy(true);
    try { const copy = await api.titles.duplicate(title.id); qc.invalidateQueries({ queryKey: ["titles"] }); toast("Copied as a new draft"); navigate(`/content/${copy.id}`); } catch (e) { toast(errMsg(e, CONTENT_MESSAGES), "bad"); } finally { setBusy(false); }
  };
  return (
    <Card title="Publishing" actions={<Badge tone={statusTone(status)}>{status}</Badge>}>
      <div className="grid gap-3 text-sm">
        {status === "scheduled" && title.publishAt && <p>Goes live on <strong>{fmtDateTime(title.publishAt)}</strong>.</p>}
        {status === "published" && title.publishedAt && <p className="text-muted">Live since {fmtDateTime(title.publishedAt)}.</p>}
        {status !== "published" && (missing.length ? <div><p className="font-medium">Before you can publish</p><Missing items={missing} /></div> : <Ready />)}
        {dirty && <p className="text-warn">Save your changes before publishing or submitting for review.</p>}
        <div className="flex flex-wrap gap-2">
          {can("content.publish") && status !== "published" && <Button size="sm" disabled={dirty} onClick={() => setDialog("publish")}>Publish now</Button>}
          {can("content.publish") && status !== "published" && <Button size="sm" variant="secondary" disabled={dirty} onClick={() => setDialog("schedule")}>{status === "scheduled" ? "Reschedule" : "Schedule"}</Button>}
          {can("content.publish") && live && <Button size="sm" variant="secondary" onClick={() => setDialog("unpublish")}>{status === "scheduled" ? "Cancel schedule" : "Unpublish"}</Button>}
          {can("content.edit") && <Button size="sm" variant="secondary" disabled={dirty} onClick={() => setDialog("review")}>Submit for review</Button>}
          {can("content.edit") && <Button size="sm" variant="ghost" loading={busy} onClick={duplicate}>Duplicate</Button>}
          {can("content.delete") && <Button size="sm" variant="danger" onClick={() => setDialog("delete")}>Delete</Button>}
        </div>
        {live && <p className="text-xs text-dim">Edits to a published title show in the apps right away. Unpublish before deleting.</p>}
        {status === "published" && viewerUrl && <p className="text-xs text-dim">Viewer site: <a className="text-amber-ink underline" href={`${viewerUrl}/title/${title.id}`} target="_blank" rel="noreferrer">open title page</a></p>}
      </div>
      {(dialog === "publish" || dialog === "schedule") && <PublishDialog title={`${dialog === "publish" ? "Publish" : "Schedule"} “${title.title}”`} schedule={dialog === "schedule"} onClose={() => setDialog(null)}
        onConfirm={async (at) => { await api.titles.publish(title.id, at); toast(at ? "Scheduled" : "Published"); refresh(); }} />}
      <ConfirmDialog open={dialog === "review"} onClose={() => setDialog(null)} title={`Submit “${title.title}” for review?`} description={can("moderation.manage") ? "It joins the queue on the Moderation page. Publishing is not blocked by review." : "A moderator signs it off. Publishing is not blocked by review."} confirmLabel="Submit for review" optionalReason reasonLabel="Note for the reviewer (optional)" reasonMaxLength={SUBMIT_NOTE_MAX}
        onConfirm={async (note) => { await api.titles.submitReview(title.id, note).catch((e) => { throw new Error(errMsg(e, MODERATION_MESSAGES), { cause: e }); }); qc.invalidateQueries({ queryKey: ["moderation"] }); toast("Submitted for review"); }} />
      <ConfirmDialog open={dialog === "unpublish"} onClose={() => setDialog(null)} title={status === "scheduled" ? "Cancel the schedule?" : `Unpublish “${title.title}”?`} description="It leaves the apps until you publish it again." confirmLabel="Unpublish" danger
        onConfirm={async () => { await api.titles.unpublish(title.id).catch(fail); toast("Unpublished"); refresh(); }} />
      <ConfirmDialog open={dialog === "delete"} onClose={() => setDialog(null)} title={`Delete “${title.title}”?`} description="Its seasons, episodes and videos are removed too. This cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => {
          await api.titles.remove(title.id).catch(fail);
          qc.invalidateQueries({ queryKey: ["titles"] }); toast("Deleted"); navigate(`/content?type=${title.type}`, { replace: true });
        }} />
    </Card>
  );
}
