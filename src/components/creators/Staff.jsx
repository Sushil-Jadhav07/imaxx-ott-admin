/**
 * Staff accounts that belong to a creator. Listing staff needs staff.view; saving needs creators.manage and staff.manage.
 * The save endpoint replaces the whole list, so the picker keeps every chosen account (across searches and pages) and sends them all.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Dialog, Notice, Select, Skeleton, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { CREATOR_STAFF_MAX } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { FilterInput, PAGE_SIZE, Pager } from "@/components/list";
import { CREATOR_MESSAGES } from "@/components/community/messages";

const LIMIT = PAGE_SIZE;
const person = (s) => ({ id: s.id, name: s.name, email: s.email, status: s.status });

function Pick({ creator, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  /** id -> account. Starts with everyone already linked, whether or not they are on the page being shown. */
  const [chosen, setChosen] = useState(() => new Map((creator.staff ?? []).map((s) => [s.id, person(s)])));
  const [search, setSearch] = useState(""); const [status, setStatus] = useState("active"); const [page, setPage] = useState(1); const [err, setErr] = useState("");
  const params = { search: search || undefined, status: status || undefined, page, limit: LIMIT };
  const q = useQuery({ queryKey: ["staff", "creator-picker", params], queryFn: () => api.staff.list(params), placeholderData: keepPreviousData });
  const rows = q.data?.items ?? [];
  const save = useMutation({
    mutationFn: () => api.creators.setStaff(creator.id, [...chosen.keys()]),
    onSuccess: (saved) => { qc.setQueryData(["creators", "one", creator.id], saved); toast("Staff saved"); onClose(); },
    onError: (e) => setErr(errMsg(e, CREATOR_MESSAGES)),
  });
  const toggle = (s) => setChosen((m) => { const n = new Map(m); if (n.has(s.id)) n.delete(s.id); else n.set(s.id, person(s)); return n; });
  const tooMany = chosen.size > CREATOR_STAFF_MAX;
  const filtered = !!search || status !== "active";
  return (
    <Dialog open onClose={onClose} title="Staff for this creator" description="These accounts are the creator's own people. Saving replaces the whole list with everything chosen below." className="w-[min(36rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={tooMany || !chosen.size && !(creator.staff ?? []).length} loading={save.isPending} onClick={() => { setErr(""); save.mutate(); }}>Save {chosen.size} {chosen.size === 1 ? "account" : "accounts"}</Button></>}>
      <div className="grid gap-3">
        <Notice tone="info">Limiting these accounts to the creator&apos;s own titles is applied once the creator portal scope is confirmed. For now the link is a record.</Notice>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        {tooMany && <p role="alert" className="text-sm text-bad">Choose at most {CREATOR_STAFF_MAX} accounts.</p>}
        <section aria-label="Chosen accounts" className="grid gap-1.5">
          <h3 className="text-[13px] font-medium text-muted">Chosen ({chosen.size})</h3>
          {chosen.size ? (
            <ul className="flex flex-wrap gap-1.5">
              {[...chosen.values()].map((s) => (
                <li key={s.id} className="flex items-center gap-1 rounded-full border border-amber/40 bg-amber/10 py-1 pl-3 pr-1 text-xs">
                  <span className="max-w-40 truncate">{s.name}</span>
                  <button type="button" aria-label={`Remove ${s.name}`} onClick={() => toggle(s)} className="grid size-5 place-items-center rounded-full hover:bg-text/10"><X className="size-3" aria-hidden /></button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No one is chosen. Saving will leave this creator without staff.</p>}
        </section>
        <div className="flex flex-wrap gap-2">
          <FilterInput type="search" aria-label="Search staff by name or email" placeholder="Search by name or email" value={search} onChange={(v) => { setSearch(v); setPage(1); }} className="min-w-0 flex-1" maxLength={100} />
          <Select variant="filter" aria-label="Account status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "active", label: "Active" }, { value: "disabled", label: "Disabled" }, { value: "", label: "All" }]} />
        </div>
        {q.isPending ? <Skeleton className="h-40" /> : q.isError ? (
          <div role="alert" className="text-sm text-bad"><p>{errMsg(q.error)}</p><Button size="sm" variant="secondary" className="mt-2" onClick={() => q.refetch()}>Try again</Button></div>
        ) : !rows.length ? <p className="text-sm text-muted">{filtered ? "No staff accounts match this search." : "There are no staff accounts yet."}</p> : (
          <>
            <ul aria-label="Staff accounts" aria-busy={q.isPlaceholderData || undefined} className="grid gap-1.5">
              {rows.map((s) => (
                <li key={s.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line-soft p-2.5 hover:bg-text/[0.04]">
                    <input type="checkbox" className="size-4 accent-amber" checked={chosen.has(s.id)} onChange={() => toggle(s)} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}</span><span className="block truncate text-xs text-dim">{s.email}</span></span>
                    {s.status && s.status !== "active" && <Badge>{s.status}</Badge>}
                  </label>
                </li>
              ))}
            </ul>
            <Pager page={page} limit={LIMIT} total={q.data?.total} onPage={setPage} />
          </>
        )}
      </div>
    </Dialog>
  );
}

/** What is still missing before the staff list can be changed, in words. */
export function staffEditNeeds(can) {
  const missing = [];
  if (!can("creators.manage")) missing.push("creators.manage");
  if (!can("staff.manage")) missing.push("staff.manage");
  if (!can("staff.view")) missing.push("staff.view");
  return missing;
}

export function CreatorStaff({ creator }) {
  const { can } = useStaff();
  const [editing, setEditing] = useState(false);
  const staff = creator.staff ?? [];
  const missing = staffEditNeeds(can);
  return (
    <Card title={`Staff (${staff.length})`} actions={!missing.length && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit staff</Button>}>
      {staff.length ? (
        <ul className="grid gap-1.5">{staff.map((s) => <li key={s.id} className="flex items-center gap-3 rounded-lg border border-line-soft p-2.5"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}</span><span className="block truncate text-xs text-dim">{s.email}</span></span>{s.status && s.status !== "active" && <Badge>{s.status}</Badge>}</li>)}</ul>
      ) : <p className="text-sm text-muted">No staff accounts are linked to this creator.</p>}
      {missing.length > 0 && can("creators.manage") && <p className="mt-3 text-xs text-dim">Changing the staff list needs {missing.join(", ").replace(/, ([^,]*)$/, " and $1")} as well.</p>}
      {editing && <Pick creator={creator} onClose={() => setEditing(false)} />}
    </Card>
  );
}
