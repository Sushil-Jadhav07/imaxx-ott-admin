/** One creator (/admin/creators/{id}): profile, status, titles, staff and performance. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Notice, Switch, useToast } from "@/ui";
import { api, errMsg, fmtDate, useStaff } from "@/lib/client";
import { CREATOR_STATUSES, CREATOR_TYPES } from "@/contracts";
import { creatorActions, SUSPEND_REASON_MAX, sharePercent, suspendBody, suspendProblem } from "@/lib/communityForm";
import { Card, PageHead } from "@/components/ui";
import { QueryState } from "@/components/list";
import { CreatorDialog } from "@/components/creators/CreatorDialog";
import { Performance } from "@/components/creators/Performance";
import { CreatorStaff } from "@/components/creators/Staff";
import { CreatorTitles } from "@/components/creators/Titles";
import { CREATOR_MESSAGES, CREATOR_TONE } from "@/components/community/messages";

const Facts = ({ rows }) => <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="break-words">{v || <span className="text-dim">Not given</span>}</dd></div>)}</dl>;
const link = (href) => (href ? <a href={href} target="_blank" rel="noreferrer" className="text-amber-ink hover:underline">{href}</a> : null);

function Profile({ creator }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("creators.manage");
  const [edit, setEdit] = useState(false); const [dialog, setDialog] = useState(null); const [unpublish, setUnpublish] = useState(false);
  const acts = creatorActions(creator);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["creators"] }); };
  const run = async (body, done) => {
    let saved;
    try { saved = await api.creators.setStatus(creator.id, body); } catch (e) { refresh(); throw new Error(errMsg(e, CREATOR_MESSAGES), { cause: e }); }
    qc.setQueryData(["creators", "one", creator.id], saved); refresh();
    toast(typeof done === "function" ? done(saved) : done);
  };
  const button = (type, label, variant = "secondary") => <Button variant={variant} onClick={() => { setUnpublish(false); setDialog(type); }}>{label}</Button>;
  return (
    <>
      <PageHead title={creator.name} sub={`${CREATOR_TYPES.find(([v]) => v === creator.type)?.[1] ?? creator.type} · added ${fmtDate(creator.createdAt)}`}
        actions={manage && <>
          <Button variant="secondary" onClick={() => setEdit(true)}>Edit</Button>
          {acts.includes("approve") && button("approve", "Approve", "primary")}
          {acts.includes("reactivate") && button("reactivate", "Reactivate", "primary")}
          {acts.includes("suspend") && button("suspend", "Suspend", "danger")}
        </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {creator.status === "suspended" && <Notice tone="bad" title="This creator is suspended">{creator.statusReason || "No reason was given."}</Notice>}
        {creator.status === "pending" && <Notice tone="warn" title="Waiting for approval">{manage ? "Approve the creator once their details are checked." : "A manager has to approve this creator."}</Notice>}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <Card title="Profile" actions={<Badge tone={CREATOR_TONE[creator.status] ?? "neutral"}>{CREATOR_STATUSES.find(([v]) => v === creator.status)?.[1] ?? creator.status}</Badge>}>
            <Facts rows={[["Contact", creator.contactName], ["Email", creator.email], ["Phone", creator.phone], ["Website", link(creator.website)], ["Revenue share", sharePercent(creator.revenueSharePercent)], ["About", creator.bio && <span className="whitespace-pre-wrap">{creator.bio}</span>], ["Internal notes", creator.notes && <span className="whitespace-pre-wrap">{creator.notes}</span>]]} />
          </Card>
          <CreatorStaff creator={creator} />
        </div>
        <CreatorTitles creator={creator} />
        <Performance creator={creator} />
      </div>
      {edit && <CreatorDialog creator={creator} onClose={() => setEdit(false)} onSaved={(saved) => saved && qc.setQueryData(["creators", "one", creator.id], (old) => ({ ...old, ...saved }))} />}
      <ConfirmDialog open={dialog === "approve"} onClose={() => setDialog(null)} title={`Approve ${creator.name}?`} description="The creator becomes active." confirmLabel="Approve" onConfirm={() => run({ action: "approve" }, "Creator approved")} />
      <ConfirmDialog open={dialog === "reactivate"} onClose={() => setDialog(null)} title={`Reactivate ${creator.name}?`} description="Their titles stay unpublished until each one is published again." confirmLabel="Reactivate" onConfirm={() => run({ action: "reactivate" }, "Creator reactivated")} />
      <ConfirmDialog open={dialog === "suspend"} onClose={() => setDialog(null)} title={`Suspend ${creator.name}?`} description="Suspended creators cannot publish. The reason is kept in the audit log." confirmLabel="Suspend" danger requireReason reasonLabel="Reason" reasonMaxLength={SUSPEND_REASON_MAX}
        onConfirm={async (reason) => { const bad = suspendProblem(reason); if (bad) throw new Error(bad); await run(suspendBody(reason, unpublish), (s) => (s?.unpublishedTitles ? `Creator suspended, ${s.unpublishedTitles} ${s.unpublishedTitles === 1 ? "title" : "titles"} taken off the apps` : "Creator suspended")); }}>
        <Switch label="Take their titles off the apps" description={`${creator.publishedTitles ?? 0} published ${creator.publishedTitles === 1 ? "title is" : "titles are"} live now.`} checked={unpublish} onChange={setUnpublish} />
      </ConfirmDialog>
    </>
  );
}

export default function CreatorDetail() {
  const { id } = useParams();
  const q = useQuery({ queryKey: ["creators", "one", id], queryFn: () => api.creators.get(id) });
  return (
    <>
      <Link to="/creators" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden />Creators</Link>
      <QueryState query={q}>{q.data && <Profile key={q.data.id} creator={q.data} />}</QueryState>
    </>
  );
}
