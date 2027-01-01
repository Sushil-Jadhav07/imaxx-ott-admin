/** Rent and buy prices of every title, one at a time or in bulk (/admin/pricing/titles). Needs pricing.manage. */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Film, Pencil } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Select, statusTone, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDate, money } from "@/lib/client";
import { ACCESS_TYPES, TITLE_STATUSES } from "@/contracts";
import { BULK_MAX } from "@/lib/pricingForm";
import { PageHead } from "@/components/ui";
import { PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { EditPrice } from "@/components/pricing/EditPrice";
import { BulkPrice } from "@/components/pricing/BulkPrice";

const LIMIT = PAGE_SIZE;
const KEYS = ["q", "accessType", "status"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const accessName = Object.fromEntries(ACCESS_TYPES);

export default function Pricing() {
  const f = useFilters();
  const [edit, setEdit] = useState(null); const [bulk, setBulk] = useState(false);
  /** Titles ticked for a bulk edit stay ticked across pages and searches. */
  const [picked, setPicked] = useState(() => new Map());
  const query = { ...Object.fromEntries(KEYS.map((k) => [k, f.get(k)])), page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["pricing", "list", query], queryFn: () => api.pricing.titles(query), placeholderData: keepPreviousData });
  const items = q.data?.items ?? [];
  const filtered = KEYS.some((k) => f.get(k));
  const full = picked.size >= BULK_MAX;
  const toggle = (row) => setPicked((m) => { const n = new Map(m); if (n.has(row.titleId)) n.delete(row.titleId); else if (n.size < BULK_MAX) n.set(row.titleId, row); return n; });
  const pageAll = items.length > 0 && items.every((r) => picked.has(r.titleId));
  const togglePage = () => setPicked((m) => { const n = new Map(m); if (pageAll) items.forEach((r) => n.delete(r.titleId)); else for (const r of items) if (n.size < BULK_MAX) n.set(r.titleId, r); return n; });
  const filter = (key, label, all, options) => <Select variant="filter" aria-label={label} value={f.get(key)} onChange={(v) => f.set(key, v)} options={[{ value: "", label: all }, ...options]} />;
  return (
    <>
      <PageHead title="Title pricing" sub="Ways to watch, rent and buy prices of every title, in rupees including GST. Changes apply to new purchases; existing rentals and purchases keep what was paid." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search by title" value={f.get("q")} onChange={(v) => f.set("q", v)} />
        {filter("accessType", "Access", "Any access", ACCESS_TYPES.map(([v, label]) => ({ value: v, label })))}
        {filter("status", "Status", "All statuses", TITLE_STATUSES.map((s) => ({ value: s, label: cap(s) })))}
      </div>
      {picked.size > 0 && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm">
          <p><strong>{picked.size}</strong> {picked.size === 1 ? "title" : "titles"} selected{full ? ` (the most you can edit at once is ${BULK_MAX})` : ""}</p>
          <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setPicked(new Map())}>Clear</Button><Button size="sm" onClick={() => setBulk(true)}><Pencil className="size-3.5" aria-hidden />Edit prices</Button></div>
        </div>
      )}
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "Nothing matches", text: "Change the search or the filters." } : { title: "No titles yet", text: "Titles appear here once they are created." }}>
        <Table caption="Title pricing" tableClassName="min-w-[56rem]">
          <THead>
            <Th className="w-10"><input type="checkbox" aria-label="Select every title on this page" className="size-4 accent-amber" checked={pageAll} onChange={togglePage} /></Th>
            <Th>Title</Th><Th>Status</Th><Th>Ways to watch</Th><Th>Rent</Th><Th>Buy</Th><Th>Updated</Th><Th><span className="sr-only">Actions</span></Th>
          </THead>
          <tbody>
            {items.map((r) => (
              <Tr key={r.titleId}>
                <Td><input type="checkbox" aria-label={`Select ${r.title}`} className="size-4 accent-amber" checked={picked.has(r.titleId)} disabled={!picked.has(r.titleId) && full} onChange={() => toggle(r)} /></Td>
                <Td>
                  <div className="flex items-center gap-3 font-medium">
                    {r.posterUrl ? <img src={r.posterUrl} alt="" className="h-12 w-8 shrink-0 rounded object-cover" /> : <span className="grid h-12 w-8 shrink-0 place-items-center rounded bg-surface-3 text-dim"><Film className="size-4" aria-hidden /></span>}
                    <span className="min-w-0"><span className="block">{r.title}</span><span className="block text-xs font-normal text-dim">{cap(r.type)}</span></span>
                  </div>
                </Td>
                <Td><Badge tone={statusTone(r.status)}>{r.status}</Badge></Td>
                <Td><div className="flex flex-wrap gap-1">{(r.accessTypes ?? []).map((a) => <Badge key={a} tone={a === "free" ? "ok" : "neutral"}>{accessName[a] ?? a}</Badge>)}</div></Td>
                <Td className="whitespace-nowrap">{r.rentPrice !== null && r.rentPrice !== undefined ? <>{money(r.rentPrice)}<span className="block text-xs text-dim">{r.rentWindowHours ? `${r.rentWindowHours} hours` : "no window"}</span></> : <span className="text-dim">—</span>}</Td>
                <Td className="whitespace-nowrap">{r.buyPrice !== null && r.buyPrice !== undefined ? money(r.buyPrice) : <span className="text-dim">—</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(r.updatedAt)}</Td>
                <Td className="text-right"><Button size="sm" variant="secondary" aria-label={`Edit prices of ${r.title}`} onClick={() => setEdit(r)}><Pencil className="size-3.5" aria-hidden />Edit</Button></Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      {edit && <EditPrice key={edit.titleId} row={edit} onClose={() => setEdit(null)} />}
      {bulk && <BulkPrice rows={[...picked.values()]} onClose={() => setBulk(false)} onSaved={(ids) => setPicked((m) => { const n = new Map(m); ids.forEach((i) => n.delete(i)); return n; })} />}
    </>
  );
}
