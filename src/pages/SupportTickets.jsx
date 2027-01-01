/** Support tickets raised by viewers (/admin/support/tickets). Reading needs support.view. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Button, cn, Select, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDateTime } from "@/lib/client";
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_SORTS, TICKET_STATUSES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { SupportTabs } from "@/components/support/SupportTabs";
import { categoryName, needsStaff, PRIORITY_TONE, priorityName, STATUS_TONE, statusName } from "@/components/support/messages";

const LIMIT = PAGE_SIZE;
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

function Chip({ on, count, children, onClick }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium", on ? "border-amber bg-amber/15 text-amber-ink" : "border-line text-muted hover:text-text")}>
      {children}{count !== undefined && <span className="tabular-nums opacity-80">{count}</span>}
    </button>
  );
}

export default function SupportTickets() {
  const f = useFilters();
  const filters = { status: f.get("status"), priority: f.get("priority"), category: f.get("category"), assignedTo: f.get("assignedTo"), userId: f.get("userId"), q: f.get("q"), sort: f.get("sort") };
  const query = { ...filters, page: f.page, limit: LIMIT };
  const summary = useQuery({ queryKey: ["support", "summary"], queryFn: api.support.summary });
  const q = useQuery({ queryKey: ["support", "tickets", query], queryFn: () => api.support.tickets(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const s = summary.data;
  const filtered = Object.entries(filters).some(([k, v]) => v && k !== "sort");
  const filter = (k, label, all, choices) => <Select variant="filter" aria-label={label} value={f.get(k)} onChange={(v) => f.set(k, v)} options={[{ value: "", label: all }, ...choices]} />;
  const active = s ? (s.open ?? 0) + (s.inProgress ?? 0) + (s.waitingOnUser ?? 0) : undefined;
  const counts = s && { open: s.open, in_progress: s.inProgress, waiting_on_user: s.waitingOnUser, resolved: s.resolved, closed: s.closed };
  return (
    <>
      <PageHead title="Support tickets" sub="Requests from viewers. The ones that need an answer come first." />
      <SupportTabs />
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Quick filters">
        <Chip on={!f.get("status")} onClick={() => f.set("status", "")}>All</Chip>
        <Chip on={f.get("status") === "active"} count={active} onClick={() => f.set("status", "active")}>Active</Chip>
        {TICKET_STATUSES.map(([value, label]) => <Chip key={value} on={f.get("status") === value} count={counts?.[value]} onClick={() => f.set("status", value)}>{label}</Chip>)}
        <Chip on={f.get("assignedTo") === "none"} count={s?.unassigned} onClick={() => f.set("assignedTo", f.get("assignedTo") === "none" ? "" : "none")}>Unassigned</Chip>
        <Chip on={f.get("assignedTo") === "me"} count={s?.assignedToMe} onClick={() => f.set("assignedTo", f.get("assignedTo") === "me" ? "" : "me")}>Assigned to me</Chip>
      </div>
      {s?.awaitingStaffReply > 0 && <p className="mb-3 text-sm text-muted">{s.awaitingStaffReply} {s.awaitingStaffReply === 1 ? "ticket is" : "tickets are"} waiting for a staff reply.</p>}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="#1042, subject, email or name" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        {filter("priority", "Priority", "Any priority", options(TICKET_PRIORITIES))}
        {filter("category", "Category", "Any category", options(TICKET_CATEGORIES))}
        <Select variant="filter" aria-label="Sort" value={f.get("sort") || "priority"} onChange={(v) => f.set("sort", v === "priority" ? "" : v)} options={options(TICKET_SORTS)} />
        {filters.userId && <Button variant="secondary" onClick={() => f.set("userId", "")}>One viewer&apos;s tickets<X className="size-4" aria-label="Show all viewers" /></Button>}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No tickets match", text: "Change the search or the filters." } : { title: "No tickets yet", text: "Requests viewers send from the apps' help screen appear here." }}>
        <Table caption="Support tickets" tableClassName="min-w-[56rem]">
          <THead><Th className="w-20">Ticket</Th><Th>Subject</Th><Th>Viewer</Th><Th>Priority</Th><Th>Status</Th><Th>Assigned to</Th><Th>Last message</Th></THead>
          <tbody>
            {items.map((t) => (
              <Tr key={t.id}>
                <Td className="whitespace-nowrap tabular-nums text-muted">#{t.number}</Td>
                <Td className="max-w-xs">
                  <Link to={`/support/tickets/${t.id}`} className="block truncate font-medium hover:text-amber-ink">{t.subject}</Link>
                  <span className="text-xs text-dim">{categoryName[t.category] ?? t.category}{t.platform ? ` · ${t.platform}` : ""}</span>
                </Td>
                <Td className="max-w-[14rem]"><p className="truncate">{t.user?.name || t.user?.email}</p>{t.user?.name && <p className="truncate text-xs text-dim">{t.user.email}</p>}</Td>
                <Td><Badge tone={PRIORITY_TONE[t.priority]}>{priorityName[t.priority] ?? t.priority}</Badge></Td>
                <Td><span className="flex flex-wrap gap-1"><Badge tone={STATUS_TONE[t.status]}>{statusName[t.status] ?? t.status}</Badge>{needsStaff(t) && <Badge tone="amber">needs reply</Badge>}</span></Td>
                <Td>{t.assignedTo ? t.assignedTo.name || t.assignedTo.email : <span className="text-dim">Unassigned</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(t.lastMessageAt)}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
    </>
  );
}
