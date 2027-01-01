/** Titles for review: the content team submits, a moderator approves (optionally publishing) or asks for changes. */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, cn, Field, Input, Switch, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { REVIEW_QUEUE } from "@/contracts";
import { missingLabel } from "@/lib/rules";
import { missingList, REQUEST_NOTE_MAX, titleDecisionBody, titleDecisionErrors } from "@/lib/communityForm";
import { PAGE_SIZE, Pager, QueryState, useFilters } from "@/components/list";
import { MODERATION_MESSAGES, REVIEW_NAME, REVIEW_TONE } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;

function Decision({ item, action, onClose }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [publish, setPublish] = useState(false); const [publishAt, setPublishAt] = useState("");
  const canPublish = can("content.publish");
  const approve = action === "approve";
  const run = async (note) => {
    const form = { note, publish, publishAt };
    const errors = titleDecisionErrors(action, form);
    if (errors.note || errors.publishAt) throw new Error(errors.note ?? errors.publishAt);
    try { await api.moderation.decideTitle(item.title.id, titleDecisionBody(action, form)); } catch (e) {
      qc.invalidateQueries({ queryKey: ["moderation"] });
      const missing = missingList(e.details).map(missingLabel);
      throw new Error(e.code === "NOT_READY_TO_PUBLISH" && missing.length ? `It cannot be published yet. Missing: ${missing.join(", ")}. Nothing was changed.` : errMsg(e, MODERATION_MESSAGES), { cause: e });
    }
    qc.invalidateQueries({ queryKey: ["moderation"] }); qc.invalidateQueries({ queryKey: ["titles"] });
    toast(approve ? (publish ? (publishAt ? "Approved and scheduled" : "Approved and published") : "Approved") : "Changes requested");
  };
  return (
    <ConfirmDialog open onClose={onClose} title={approve ? `Approve “${item.title.title}”?` : `Request changes to “${item.title.title}”?`}
      description={approve ? "Approving is a sign-off. The title stays as it is unless you publish it here." : "The content team sees your note on the title."}
      confirmLabel={approve ? "Approve" : "Request changes"} requireReason={!approve} optionalReason={approve} reasonLabel={approve ? "Note (optional)" : "What should change?"} reasonMaxLength={REQUEST_NOTE_MAX} onConfirm={run}>
      {approve && (canPublish
        ? <>
          <Switch label="Publish as well" description="Makes the title live in the apps. The usual publishing checks apply." checked={publish} onChange={setPublish} />
          {publish && <Field label="Publish at (India time)" hint="Leave empty to publish right away.">{(p) => <Input {...p} type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />}</Field>}
        </>
        : <p className="text-sm text-muted">Publishing needs the content.publish permission, so this only approves.</p>)}
    </ConfirmDialog>
  );
}

export default function TitleQueue() {
  const { can } = useStaff(); const f = useFilters();
  const status = REVIEW_QUEUE.some(([v]) => v === f.get("status")) ? f.get("status") : "submitted";
  const query = { status, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["moderation", "titles", query], queryFn: () => api.moderation.titles(query), placeholderData: keepPreviousData });
  const [dialog, setDialog] = useState(null);
  const items = q.data?.items ?? [];
  const seeTitles = can("content.view");
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Review status">
        {REVIEW_QUEUE.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={status === value} onClick={() => f.set("status", value === "submitted" ? "" : value)}
            className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium", status === value ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>{label}</button>
        ))}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: status === "submitted" ? "Nothing is waiting for review" : "No titles here", text: status === "submitted" ? "Titles the content team submits for review appear here, oldest first." : "Titles with this review status appear here." }}>
        <Table caption="Titles for review" tableClassName="min-w-[52rem]">
          <THead><Th>Title</Th><Th>Review</Th><Th>Submitted by</Th><Th>Note</Th><Th>Reviewed</Th><Th className="text-right">Decision</Th></THead>
          <tbody>
            {items.map((it) => (
              <Tr key={it.title.id}>
                <Td className="max-w-[16rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    {it.title.posterUrl ? <img src={it.title.posterUrl} alt="" className="h-12 w-8 shrink-0 rounded bg-surface-3 object-cover" /> : <span aria-hidden className="h-12 w-8 shrink-0 rounded bg-surface-3" />}
                    <span className="min-w-0">
                      {seeTitles ? <Link to={`/content/${it.title.id}`} className="block truncate font-medium hover:text-amber-ink">{it.title.title}</Link> : <span className="block truncate font-medium">{it.title.title}</span>}
                      <span className="text-xs text-dim">{it.title.type === "movie" ? "Movie" : "Series"} · {it.publishStatus}</span>
                    </span>
                  </span>
                </Td>
                <Td><Badge tone={REVIEW_TONE[it.reviewStatus] ?? "neutral"}>{REVIEW_NAME[it.reviewStatus] ?? it.reviewStatus}</Badge></Td>
                <Td className="whitespace-nowrap"><p>{it.submittedBy?.name ?? "—"}</p><p className="text-xs text-dim">{it.submittedAt ? fmtDateTime(it.submittedAt) : ""}</p></Td>
                <Td className="max-w-[18rem]"><p className="line-clamp-3 whitespace-pre-wrap text-muted">{it.note || <span className="text-dim">No note</span>}</p></Td>
                <Td className="whitespace-nowrap">{it.reviewedBy?.name ? <><p>{it.reviewedBy.name}</p><p className="text-xs text-dim">{it.reviewedAt ? fmtDateTime(it.reviewedAt) : ""}</p></> : <span className="text-dim">—</span>}</Td>
                <Td className="text-right">
                  {it.reviewStatus === "submitted"
                    ? <span className="inline-flex gap-2"><Button size="sm" aria-label={`Approve ${it.title.title}`} onClick={() => setDialog({ item: it, action: "approve" })}>Approve</Button><Button size="sm" variant="secondary" aria-label={`Request changes to ${it.title.title}`} onClick={() => setDialog({ item: it, action: "request_changes" })}>Request changes</Button></span>
                    : <span className="text-xs text-dim">Decided</span>}
                </Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {dialog && <Decision key={`${dialog.item.title.id}${dialog.action}`} {...dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
