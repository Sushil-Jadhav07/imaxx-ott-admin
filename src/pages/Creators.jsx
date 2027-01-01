/** Creator and studio directory (/admin/creators). Reading needs creators.view or creators.manage; adding needs creators.manage. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, Button, Select, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDate, useStaff } from "@/lib/client";
import { CREATOR_STATUSES, CREATOR_TYPES } from "@/contracts";
import { sharePercent } from "@/lib/communityForm";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { CreatorDialog } from "@/components/creators/CreatorDialog";
import { CREATOR_TONE } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

export default function Creators() {
  const { can } = useStaff(); const f = useFilters(); const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const query = { status: f.get("status") || undefined, type: f.get("type") || undefined, q: f.get("q") || undefined, page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["creators", "list", query], queryFn: () => api.creators.list(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const filtered = !!(query.status || query.type || query.q);
  const manage = can("creators.manage");
  return (
    <>
      <PageHead title="Creators" sub="Studios and individual creators, the titles they own and how those titles perform. Pending ones come first."
        actions={manage && <Button onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />New creator</Button>} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox label="Name, email or contact" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "Any status" }, ...options(CREATOR_STATUSES)]} />
        <Select variant="filter" aria-label="Type" value={f.get("type")} onChange={(v) => f.set("type", v)} options={[{ value: "", label: "Any type" }, ...options(CREATOR_TYPES)]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No creators match", text: "Change the search or the filters." } : { title: "No creators yet", text: manage ? "Add the first creator or studio." : "None have been added.", action: manage && <Button onClick={() => setAdding(true)}>New creator</Button> }}>
        <Table caption="Creators" tableClassName="min-w-[52rem]">
          <THead><Th>Name</Th><Th>Type</Th><Th>Status</Th><Th>Contact</Th><Th className="text-right">Titles</Th><Th className="text-right">Revenue share</Th><Th>Added</Th></THead>
          <tbody>
            {items.map((c) => (
              <Tr key={c.id}>
                <Td className="max-w-[16rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    {c.logoUrl ? <img src={c.logoUrl} alt="" className="size-9 shrink-0 rounded-md bg-surface-3 object-cover" /> : <span aria-hidden className="size-9 shrink-0 rounded-md bg-surface-3" />}
                    <Link to={`/creators/${c.id}`} className="truncate font-medium hover:text-amber-ink">{c.name}</Link>
                  </span>
                </Td>
                <Td className="text-muted">{CREATOR_TYPES.find(([v]) => v === c.type)?.[1] ?? c.type}</Td>
                <Td><Badge tone={CREATOR_TONE[c.status] ?? "neutral"}>{CREATOR_STATUSES.find(([v]) => v === c.status)?.[1] ?? c.status}</Badge></Td>
                <Td className="max-w-[14rem]"><p className="truncate">{c.contactName || <span className="text-dim">—</span>}</p>{c.email && <p className="truncate text-xs text-dim">{c.email}</p>}</Td>
                <Td className="whitespace-nowrap text-right tabular-nums">{c.titleCount ?? 0}<span className="text-xs text-dim"> ({c.publishedTitles ?? 0} live)</span></Td>
                <Td className="text-right tabular-nums text-muted">{sharePercent(c.revenueSharePercent)}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(c.createdAt)}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {adding && <CreatorDialog onClose={() => setAdding(false)} onSaved={(c) => c?.id && navigate(`/creators/${c.id}`)} />}
    </>
  );
}
