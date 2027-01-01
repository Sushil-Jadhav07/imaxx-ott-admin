import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Field, Select, Table, Td, Th, THead, Tr } from "@/ui";
import { api, fmtDateTime, useStaff } from "@/lib/client";
import { toIstOffset } from "@/lib/rules";
import { PageHead } from "@/components/ui";
import { FilterInput, PAGE_SIZE, Pager, QueryState, useFilters } from "@/components/list";

const LIMIT = PAGE_SIZE;
const ACTIONS = ["auth.*", "staff.*", "role.*", "title.*", "season.*", "episode.*", "video.*", "image.*", "category.*", "language.*", "genre.*", "person.*"];
const show = (v) => (v === null || v === undefined || v === "" ? "empty" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** changes: { field: { from, to } } for edits; other shapes are shown as field: value. */
function Changes({ changes }) {
  const rows = Object.entries(changes ?? {});
  if (!rows.length) return <span className="text-dim">None</span>;
  return (
    <ul className="grid gap-0.5">
      {rows.map(([k, v]) => (
        <li key={k} className="break-all"><span className="text-muted">{k}:</span>{" "}
          {v && typeof v === "object" && ("from" in v || "to" in v) ? <><span className="text-dim line-through">{show(v.from)}</span> → <span>{show(v.to)}</span></> : show(v)}
        </li>
      ))}
    </ul>
  );
}

export default function Audit() {
  const f = useFilters(); const { can } = useStaff();
  const query = {
    actorId: f.get("actorId"), action: f.get("action"), entityType: f.get("entityType"), entityId: f.get("entityId"),
    from: toIstOffset(f.get("from")), to: toIstOffset(f.get("to")), page: f.page, limit: LIMIT,
  };
  const q = useQuery({ queryKey: ["audit", query], queryFn: () => api.auditLogs(query), placeholderData: keepPreviousData });
  const staff = useQuery({ queryKey: ["staff", { limit: 100 }], queryFn: () => api.staff.list({ limit: 100 }), enabled: can("staff.view") });
  const items = q.data?.items ?? [];
  const text = (key, label, props) => <Field label={label}>{(p) => <FilterInput {...p} {...props} value={f.get(key)} onChange={(v) => f.set(key, v)} />}</Field>;
  const filtered = ["actorId", "action", "entityType", "entityId", "from", "to"].some((k) => f.get(k));
  return (
    <>
      <PageHead title="Audit log" sub="Every change, newest first. Entries cannot be edited or deleted." />
      <div className="mb-4 grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-3">
        {can("staff.view")
          ? <Field label="Who">{(p) => <Select {...p} value={f.get("actorId")} onChange={(v) => f.set("actorId", v)} options={[{ value: "", label: "Anyone" }, ...(staff.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.email})` }))]} />}</Field>
          : text("actorId", "Actor id")}
        {text("action", "Action (end with * for a group)", { list: "audit-actions", placeholder: "staff.update or role.*" })}
        <datalist id="audit-actions">{ACTIONS.map((a) => <option key={a} value={a} />)}</datalist>
        {text("entityType", "Item type", { placeholder: "admin, role, title…" })}
        {text("entityId", "Item id")}
        {text("from", "From (India time)", { type: "datetime-local" })}
        {text("to", "To (India time)", { type: "datetime-local" })}
        {filtered && <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => f.setMany({ actorId: "", action: "", entityType: "", entityId: "", from: "", to: "" })}>Clear filters</Button>}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No entries match", text: "Change the filters." }}>
        <Table caption="Audit log" tableClassName="min-w-[52rem]">
          <THead><Th>When</Th><Th>Who</Th><Th>Action</Th><Th>Item</Th><Th>Changes (from → to)</Th></THead>
          <tbody>
            {items.map((e) => (
              <Tr key={e.id} className="align-top">
                <Td className="whitespace-nowrap align-top text-muted">{fmtDateTime(e.createdAt)}</Td>
                <Td className="align-top">{e.actor?.name ?? <span className="text-muted">system</span>}{e.actor?.email && <span className="block text-xs text-dim">{e.actor.email}</span>}{e.ip && <span className="block text-xs text-dim">{e.ip}</span>}</Td>
                <Td className="align-top font-mono text-[13px]">{e.action}</Td>
                <Td className="align-top">{e.entityType}{e.entityId && <button type="button" className="block max-w-40 truncate text-xs text-amber-ink hover:underline" title={`Show everything for ${e.entityId}`} onClick={() => f.setMany({ entityType: e.entityType, entityId: e.entityId })}>{e.entityId}</button>}</Td>
                <Td className="max-w-md align-top text-[13px]"><Changes changes={e.changes} /></Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
    </>
  );
}
