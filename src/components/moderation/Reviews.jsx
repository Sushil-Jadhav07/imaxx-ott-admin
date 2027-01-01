/** Viewer reviews: the flagged queue first, with keep / hide / delete decisions. */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, cn, Dialog, ErrorState, Select, Skeleton, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { REVIEW_STATUSES } from "@/contracts";
import { humanize, reasonCounts, REVIEW_REASON_MAX, reviewBody, reviewReasonProblem } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { MODERATION_MESSAGES } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const ACTIONS = {
  keep: { title: "Keep this review?", description: "It shows in the apps again and its open reports are cleared.", label: "Keep review" },
  hide: { title: "Hide this review?", description: "It leaves the apps. The author still sees it, marked as hidden.", label: "Hide review" },
  delete: { title: "Delete this review?", description: "It is removed for good. This cannot be undone.", label: "Delete review", danger: true },
};

const Stars = ({ rating }) => (
  <span className="inline-flex items-center gap-0.5" role="img" aria-label={`Rating ${rating} of 5`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden className={cn("size-4", n <= rating ? "fill-amber text-amber" : "text-dim")} />)}
  </span>
);

function Detail({ id, onClose }) {
  const q = useQuery({ queryKey: ["moderation", "review", id], queryFn: () => api.moderation.review(id) });
  const r = q.data;
  return (
    <Dialog open onClose={onClose} title="Review and its reports" className="w-[min(40rem,calc(100vw-2rem))]" footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
      {q.isPending ? <Skeleton className="h-40" /> : q.isError ? <ErrorState message={errMsg(q.error, MODERATION_MESSAGES)} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4 text-sm">
          <div><Stars rating={r.rating} /><p className="mt-2 whitespace-pre-wrap">{r.body || <span className="text-dim">No text, rating only.</span>}</p></div>
          <p className="text-muted">{r.title?.title} · by {r.author?.profileName}{r.author?.email ? ` (${r.author.email})` : ""} · {fmtDateTime(r.createdAt)}</p>
          {r.moderationReason && <p className="text-muted">Moderation note: {r.moderationReason}{r.moderatedBy?.name ? ` (${r.moderatedBy.name}${r.moderatedAt ? `, ${fmtDateTime(r.moderatedAt)}` : ""})` : ""}</p>}
          <div>
            <h3 className="mb-2 font-semibold">Reports ({r.reports?.length ?? 0})</h3>
            {r.reports?.length ? (
              <ul className="grid gap-2">
                {r.reports.map((x) => (
                  <li key={x.id} className="rounded-lg border border-line-soft p-3">
                    <p className="flex flex-wrap items-center gap-2"><Badge tone={x.resolved ? "neutral" : "warn"}>{humanize(x.reason)}</Badge>{x.resolved && <span className="text-xs text-dim">closed</span>}<span className="text-xs text-dim">{x.reporter ? `${x.reporter} · ` : ""}{fmtDateTime(x.createdAt)}</span></p>
                    {x.note && <p className="mt-1.5 whitespace-pre-wrap text-muted">{x.note}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted">No one has reported this review.</p>}
          </div>
        </div>
      )}
    </Dialog>
  );
}

export default function Reviews() {
  const f = useFilters(); const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const status = REVIEW_STATUSES.some(([v]) => v === f.get("status")) ? f.get("status") : "flagged";
  const query = { status, rating: f.get("rating") || undefined, q: f.get("q") || undefined, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["moderation", "reviews", query], queryFn: () => api.moderation.reviews(query), placeholderData: keepPreviousData });
  const [detail, setDetail] = useState(null); const [decision, setDecision] = useState(null);
  const items = q.data?.items ?? [];
  const filtered = !!(f.get("rating") || f.get("q"));
  const seeTitles = can("content.view");
  const act = decision && ACTIONS[decision.action];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Review status">
          {REVIEW_STATUSES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={status === value} onClick={() => f.set("status", value === "flagged" ? "" : value)}
              className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium", status === value ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>{label}</button>
          ))}
        </div>
        <Select variant="filter" aria-label="Rating" value={f.get("rating")} onChange={(v) => f.set("rating", v)} options={[{ value: "", label: "Any rating" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "star" : "stars"}` }))]} />
        <SearchBox label="Search review text" value={f.get("q")} onChange={(v) => f.set("q", v)} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No reviews match", text: "Change the search or the filters." } : { title: status === "flagged" ? "No flagged reviews" : "No reviews here", text: status === "flagged" ? "Reviews that viewers report appear here, most reported first." : "Nothing matches this status." }}>
        <ul className="grid gap-3">
          {items.map((r) => (
            <li key={r.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <Stars rating={r.rating} />
                      <Badge tone={r.status === "hidden" ? "neutral" : "ok"}>{r.status === "hidden" ? "Hidden" : "Published"}</Badge>
                      {r.openReports > 0 && <Badge tone="warn">{r.openReports} open {r.openReports === 1 ? "report" : "reports"}</Badge>}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words">{r.body || <span className="text-dim">No text, rating only.</span>}</p>
                    <p className="mt-2 text-xs text-dim">
                      {seeTitles && r.title?.id ? <Link to={`/content/${r.title.id}`} className="text-muted hover:text-amber-ink">{r.title.title}</Link> : r.title?.title} · by {r.author?.profileName ?? "a viewer"} · {fmtDateTime(r.createdAt)}
                    </p>
                    {reasonCounts(r.reportReasons).length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{reasonCounts(r.reportReasons).map(([reason, n]) => <Badge key={reason}>{humanize(reason)} · {n}</Badge>)}</p>}
                    {r.moderationReason && <p className="mt-2 text-xs text-muted">Moderation note: {r.moderationReason}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" aria-label={`Details of the review by ${r.author?.profileName ?? "a viewer"}`} onClick={() => setDetail(r.id)}>Details</Button>
                    {r.status === "hidden" || r.openReports > 0 ? <Button size="sm" variant="secondary" aria-label={`Keep the review by ${r.author?.profileName ?? "a viewer"}`} onClick={() => setDecision({ id: r.id, action: "keep" })}>Keep</Button> : null}
                    {r.status !== "hidden" && <Button size="sm" variant="secondary" aria-label={`Hide the review by ${r.author?.profileName ?? "a viewer"}`} onClick={() => setDecision({ id: r.id, action: "hide" })}>Hide</Button>}
                    <Button size="sm" variant="danger" aria-label={`Delete the review by ${r.author?.profileName ?? "a viewer"}`} onClick={() => setDecision({ id: r.id, action: "delete" })}>Delete</Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
      </QueryState>
      {detail && <Detail id={detail} onClose={() => setDetail(null)} />}
      {decision && (
        <ConfirmDialog open onClose={() => setDecision(null)} title={act.title} description={act.description} confirmLabel={act.label} danger={act.danger}
          optionalReason reasonLabel="Reason (kept in the audit log)" reasonMaxLength={REVIEW_REASON_MAX}
          onConfirm={async (reason) => {
            const bad = reviewReasonProblem(reason); if (bad) throw new Error(bad);
            try { await api.moderation.decideReview(decision.id, reviewBody(decision.action, reason)); } catch (e) { throw new Error(errMsg(e, MODERATION_MESSAGES), { cause: e }); }
            qc.invalidateQueries({ queryKey: ["moderation"] });
            toast({ keep: "Review kept", hide: "Review hidden", delete: "Review deleted" }[decision.action]);
          }} />
      )}
    </>
  );
}
