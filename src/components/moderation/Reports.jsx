/** Viewer reports ("Report a problem"): resolve or dismiss, optionally closing the same problem reported by others. */
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, cn, Switch, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { REPORT_STATUSES } from "@/contracts";
import { humanize, REPORT_NOTE_MAX, reportBody, reportNoteProblem } from "@/lib/communityForm";
import { PAGE_SIZE, Pager, QueryState, useFilters } from "@/components/list";
import { MODERATION_MESSAGES } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const TONE = { open: "warn", resolved: "ok", dismissed: "neutral" };

function Decide({ report, action, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [similar, setSimilar] = useState(false);
  const resolve = action === "resolve";
  return (
    <ConfirmDialog open onClose={onClose} title={resolve ? "Resolve this report?" : "Dismiss this report?"} confirmLabel={resolve ? "Resolve" : "Dismiss"}
      description={resolve ? "Mark the problem as dealt with." : "Mark it as not a real problem."} optionalReason reasonLabel="Note (kept in the audit log)" reasonMaxLength={REPORT_NOTE_MAX}
      onConfirm={async (note) => {
        const bad = reportNoteProblem(note); if (bad) throw new Error(bad);
        let done;
        try { done = await api.moderation.decideReport(report.id, reportBody(action, { note, applyToSimilar: similar })); } catch (e) { qc.invalidateQueries({ queryKey: ["moderation"] }); throw new Error(errMsg(e, MODERATION_MESSAGES), { cause: e }); }
        qc.invalidateQueries({ queryKey: ["moderation"] });
        const more = Number(done?.closedReports) || 0;
        toast(`${resolve ? "Resolved" : "Dismissed"}${more > 0 ? ` with ${more} similar ${more === 1 ? "report" : "reports"}` : ""}`);
      }}>
      {report.similarOpen > 0 && <Switch label={`Close the ${report.similarOpen} other open ${report.similarOpen === 1 ? "report" : "reports"} of the same problem`} description="Reports of this problem on the same title or episode." checked={similar} onChange={setSimilar} />}
    </ConfirmDialog>
  );
}

export default function Reports() {
  const f = useFilters(); const { can } = useStaff();
  const status = REPORT_STATUSES.some(([v]) => v === f.get("status")) ? f.get("status") : "open";
  const query = { status, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["moderation", "reports", query], queryFn: () => api.moderation.reports(query), placeholderData: keepPreviousData });
  const [dialog, setDialog] = useState(null);
  const items = q.data?.items ?? [];
  const seeTitles = can("content.view");
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Report status">
        {REPORT_STATUSES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={status === value} onClick={() => f.set("status", value === "open" ? "" : value)}
            className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium", status === value ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>{label}</button>
        ))}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: status === "open" ? "No open reports" : "No reports here", text: status === "open" ? "Problems viewers report from the apps appear here." : "Nothing matches this status." }}>
        <Table caption="Viewer reports" tableClassName="min-w-[56rem]">
          <THead><Th>Problem</Th><Th>Title</Th><Th>Viewer</Th><Th>Status</Th><Th>Reported</Th><Th className="text-right">Decision</Th></THead>
          <tbody>
            {items.map((r) => (
              <Tr key={r.id}>
                <Td className="max-w-[18rem] align-top">
                  <Badge tone="amber">{humanize(r.reason)}</Badge>
                  {r.message && <p className="mt-1.5 whitespace-pre-wrap break-words text-muted">{r.message}</p>}
                  {r.similarOpen > 0 && r.status === "open" && <p className="mt-1.5 text-xs text-dim">{r.similarOpen} similar open {r.similarOpen === 1 ? "report" : "reports"}</p>}
                </Td>
                <Td className="max-w-[14rem] align-top">
                  {r.title?.id && seeTitles ? <Link to={`/content/${r.title.id}`} className="block truncate font-medium hover:text-amber-ink">{r.title.title}</Link> : <p className="truncate font-medium">{r.title?.title ?? "—"}</p>}
                  {r.episode && <p className="text-xs text-dim">S{r.episode.seasonNumber} E{r.episode.episodeNumber}{r.episode.title ? ` · ${r.episode.title}` : ""}</p>}
                </Td>
                <Td className="max-w-[14rem] align-top"><p className="truncate">{r.user?.email ?? <span className="text-dim">No email</span>}</p>{(r.device?.platform || r.device?.appVersion) && <p className="text-xs text-dim">{[r.device.platform, r.device.appVersion].filter(Boolean).join(" · ")}</p>}</Td>
                <Td className="align-top">
                  <Badge tone={TONE[r.status] ?? "neutral"}>{humanize(r.status)}</Badge>
                  {r.resolution && <p className="mt-1.5 max-w-[14rem] text-xs text-muted">{r.resolution.note ? `${r.resolution.note} · ` : ""}{r.resolution.by ?? ""}{r.resolution.at ? ` · ${fmtDateTime(r.resolution.at)}` : ""}</p>}
                </Td>
                <Td className="whitespace-nowrap align-top text-muted">{fmtDateTime(r.createdAt)}</Td>
                <Td className="text-right align-top">
                  {r.status === "open"
                    ? <span className="inline-flex gap-2"><Button size="sm" aria-label={`Resolve the ${humanize(r.reason)} report`} onClick={() => setDialog({ report: r, action: "resolve" })}>Resolve</Button><Button size="sm" variant="secondary" aria-label={`Dismiss the ${humanize(r.reason)} report`} onClick={() => setDialog({ report: r, action: "dismiss" })}>Dismiss</Button></span>
                    : <span className="text-xs text-dim">Closed</span>}
                </Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {dialog && <Decide key={dialog.report.id + dialog.action} {...dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
