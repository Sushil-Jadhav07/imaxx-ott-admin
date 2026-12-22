/** Staff accounts that belong to a creator. Changing the list needs creators.manage and staff.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge, Button, Dialog, Notice, Skeleton, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { CREATOR_STAFF_MAX } from "@/lib/communityForm";
import { Card } from "@/components/ui";
import { CREATOR_MESSAGES } from "@/components/community/messages";

function Pick({ creator, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [chosen, setChosen] = useState(() => new Set((creator.staff ?? []).map((s) => s.id))); const [err, setErr] = useState("");
  const q = useQuery({ queryKey: ["staff", "active-for-creators"], queryFn: () => api.staff.list({ status: "active", limit: 100 }) });
  // Linked accounts that are no longer active stay in the list, so saving does not silently drop them.
  const rows = [...(q.data?.items ?? [])];
  for (const s of creator.staff ?? []) if (!rows.some((r) => r.id === s.id)) rows.push(s);
  const save = useMutation({
    mutationFn: () => api.creators.setStaff(creator.id, [...chosen]),
    onSuccess: (saved) => { qc.setQueryData(["creators", "one", creator.id], saved); toast("Staff saved"); onClose(); },
    onError: (e) => setErr(errMsg(e, CREATOR_MESSAGES)),
  });
  const toggle = (id) => setChosen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const tooMany = chosen.size > CREATOR_STAFF_MAX;
  return (
    <Dialog open onClose={onClose} title="Staff for this creator" description="These accounts are the creator's own people. Saving replaces the whole list." className="w-[min(34rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={tooMany || q.isPending || q.isError} loading={save.isPending} onClick={() => { setErr(""); save.mutate(); }}>Save</Button></>}>
      <div className="grid gap-3">
        <Notice tone="info">Limiting these accounts to the creator&apos;s own titles is applied once the creator portal scope is confirmed. For now the link is a record.</Notice>
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        {tooMany && <p role="alert" className="text-sm text-bad">Choose at most {CREATOR_STAFF_MAX} accounts.</p>}
        {q.isPending ? <Skeleton className="h-40" /> : q.isError ? <p role="alert" className="text-sm text-bad">{errMsg(q.error)} Listing staff needs the staff.view permission.</p> : !rows.length ? <p className="text-sm text-muted">There are no staff accounts yet.</p> : (
          <ul className="grid gap-1.5">
            {rows.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line-soft p-2.5 hover:bg-text/[0.04]">
                  <input type="checkbox" className="size-4 accent-amber" checked={chosen.has(s.id)} onChange={() => toggle(s.id)} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}</span><span className="block truncate text-xs text-dim">{s.email}</span></span>
                  {s.status && s.status !== "active" && <Badge>{s.status}</Badge>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

export function CreatorStaff({ creator }) {
  const { can } = useStaff();
  const [editing, setEditing] = useState(false);
  const staff = creator.staff ?? [];
  const edit = can("creators.manage") && can("staff.manage");
  return (
    <Card title={`Staff (${staff.length})`} actions={edit && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit staff</Button>}>
      {staff.length ? (
        <ul className="grid gap-1.5">{staff.map((s) => <li key={s.id} className="flex items-center gap-3 rounded-lg border border-line-soft p-2.5"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{s.name}</span><span className="block truncate text-xs text-dim">{s.email}</span></span>{s.status && s.status !== "active" && <Badge>{s.status}</Badge>}</li>)}</ul>
      ) : <p className="text-sm text-muted">No staff accounts are linked to this creator.</p>}
      {!edit && can("creators.manage") && <p className="mt-3 text-xs text-dim">Changing the staff list also needs the staff.manage permission.</p>}
      {editing && <Pick creator={creator} onClose={() => setEditing(false)} />}
    </Card>
  );
}
