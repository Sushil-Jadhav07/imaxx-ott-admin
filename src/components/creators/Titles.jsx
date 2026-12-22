/** The titles a creator owns. A title belongs to at most one creator, so adding one moves it here. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Dialog, Skeleton, statusTone, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { Card } from "@/components/ui";
import { FilterInput } from "@/components/list";
import { CREATOR_MESSAGES } from "@/components/community/messages";

function Add({ creator, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [search, setSearch] = useState(""); const [err, setErr] = useState("");
  const q = useQuery({ queryKey: ["creators", "title-search", search], queryFn: () => api.titles.list({ search: search || undefined, limit: 20 }) });
  const owned = new Set((creator.titles ?? []).map((t) => t.id));
  const add = useMutation({
    mutationFn: (t) => api.creators.setTitles(creator.id, { add: [t.id] }),
    onSuccess: (saved, t) => { qc.setQueryData(["creators", "one", creator.id], saved); qc.invalidateQueries({ queryKey: ["creators", "list"] }); toast(`“${t.title}” now belongs to ${creator.name}`); setErr(""); },
    onError: (e) => setErr(errMsg(e, CREATOR_MESSAGES)),
  });
  return (
    <Dialog open onClose={onClose} title="Add titles" description="A title belongs to at most one creator. Adding one that has an owner moves it here." className="w-[min(36rem,calc(100vw-2rem))]" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="grid gap-3">
        <FilterInput type="search" aria-label="Search titles" placeholder="Search titles" value={search} onChange={setSearch} className="h-11" />
        {err && <p role="alert" className="text-sm text-bad">{err}</p>}
        {q.isPending ? <Skeleton className="h-40" /> : q.isError ? <p role="alert" className="text-sm text-bad">{errMsg(q.error)}</p> : !q.data.items.length ? <p className="py-6 text-center text-sm text-muted">No titles match.</p> : (
          <ul className="grid gap-1.5">
            {q.data.items.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-lg border border-line-soft p-2">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{t.title}</span><span className="text-xs text-dim">{t.type === "movie" ? "Movie" : "Series"} · {t.status}</span></span>
                {owned.has(t.id) ? <Badge tone="ok">Already here</Badge> : <Button size="sm" variant="secondary" aria-label={`Add ${t.title}`} loading={add.isPending && add.variables?.id === t.id} onClick={() => add.mutate(t)}>Add</Button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

export function CreatorTitles({ creator }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("creators.manage");
  const [adding, setAdding] = useState(false); const [removing, setRemoving] = useState(null);
  const titles = creator.titles ?? [];
  return (
    <Card title={`Titles (${titles.length})`} actions={manage && (can("content.view") ? <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>Add titles</Button> : <span className="text-xs text-dim">Adding titles needs content.view</span>)}>
      {titles.length ? (
        <ul className="grid gap-1.5">
          {titles.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-lg border border-line-soft p-2.5">
              <span className="min-w-0 flex-1">{can("content.view") ? <Link to={`/content/${t.id}`} className="block truncate font-medium hover:text-amber-ink">{t.title}</Link> : <span className="block truncate font-medium">{t.title}</span>}<span className="text-xs text-dim">{t.type === "movie" ? "Movie" : "Series"}</span></span>
              <Badge tone={statusTone(t.status)}>{t.status}</Badge>
              {manage && <Button size="sm" variant="ghost" aria-label={`Remove ${t.title}`} onClick={() => setRemoving(t)}>Remove</Button>}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No titles are linked to this creator yet.</p>}
      {adding && <Add creator={creator} onClose={() => setAdding(false)} />}
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} title={`Remove “${removing?.title}”?`} description="The title stays in the catalogue. It just no longer belongs to this creator." confirmLabel="Remove"
        onConfirm={async () => {
          let saved;
          try { saved = await api.creators.setTitles(creator.id, { remove: [removing.id] }); } catch (e) { throw new Error(errMsg(e, CREATOR_MESSAGES), { cause: e }); }
          qc.setQueryData(["creators", "one", creator.id], saved); qc.invalidateQueries({ queryKey: ["creators", "list"] }); toast("Removed");
        }} />
    </Card>
  );
}
