/** Live events (/admin/live). Reading needs live.view or live.manage; scheduling needs live.manage. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, Select, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDateTime, useStaff } from "@/lib/client";
import { LIVE_ACCESS, LIVE_STATUSES, LIVE_TONE, liveStatusLabel } from "@/lib/liveForm";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { LiveDialog } from "@/components/live/LiveDialog";
import { isLiveNotConnected, liveRetry, LiveNotConnected } from "@/components/live/NotConnected";

const LIMIT = PAGE_SIZE;

export default function Live() {
  const { can } = useStaff(); const f = useFilters(); const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const query = { status: f.get("status") || undefined, q: f.get("q") || undefined, page: f.page, limit: LIMIT };
  // The server checks the video service at most every 15 seconds, so refreshing at that pace keeps "Live" honest.
  const q = useQuery({ queryKey: ["live", "list", query], queryFn: () => api.live.list(query), placeholderData: keepPreviousData, refetchInterval: 30_000, retry: liveRetry });
  const notConnected = isLiveNotConnected(q.error);
  const items = q.data?.items ?? [];
  const filtered = !!(query.status || query.q);
  const manage = can("live.manage");
  return (
    <>
      <PageHead title="Live events" sub="Scheduled, live and finished broadcasts. Live ones come first, then the next to start."
        actions={manage && <Button disabled={notConnected} onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Schedule event</Button>} />
      {notConnected && <LiveNotConnected className="mb-4" />}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="Search by title" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "Any status" }, ...LIVE_STATUSES.map(([value, label]) => ({ value, label }))]} />
      </div>
      {!notConnected && <QueryState query={q} isEmpty={!items.length}
        empty={filtered ? { title: "No events match", text: "Change the search or the status." } : { title: "No live events yet", text: manage ? "Schedule the first one with the button above." : "Nothing has been scheduled yet." }}>
        <Table caption="Live events" tableClassName="min-w-[52rem]">
          <THead><Th>Event</Th><Th>Status</Th><Th>Starts</Th><Th>Creator</Th><Th>Who can watch</Th><Th className="text-right">Reminders</Th><Th className="text-right">Viewers</Th></THead>
          <tbody>
            {items.map((e) => (
              <Tr key={e.id}>
                <Td className="max-w-[18rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    {e.posterUrl ? <img src={e.posterUrl} alt="" className="size-9 shrink-0 rounded-md bg-surface-3 object-cover" /> : <span aria-hidden className="size-9 shrink-0 rounded-md bg-surface-3" />}
                    <span className="min-w-0">
                      <Link to={`/live/${e.id}`} className="block truncate font-medium hover:text-amber-ink">{e.title}</Link>
                      {!e.isPublished && <span className="text-xs text-dim">Staff-only</span>}
                    </span>
                  </span>
                </Td>
                <Td><Badge tone={LIVE_TONE[e.status] ?? "neutral"}>{liveStatusLabel(e.status)}</Badge></Td>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(e.scheduledAt)}</Td>
                <Td className="max-w-[12rem]"><p className="truncate">{e.creator?.name || <span className="text-dim">—</span>}</p></Td>
                <Td className="whitespace-nowrap text-muted">{LIVE_ACCESS.find(([v]) => v === e.access)?.[1].split(" (")[0] ?? e.access}</Td>
                <Td className="text-right tabular-nums text-muted">{e.stats?.reminders ?? 0}</Td>
                <Td className="text-right tabular-nums text-muted">{e.stats?.uniqueViewers ?? 0}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>}
      {adding && !notConnected && <LiveDialog onClose={() => setAdding(false)} onSaved={(e) => e?.id && navigate(`/live/${e.id}`)} />}
    </>
  );
}
