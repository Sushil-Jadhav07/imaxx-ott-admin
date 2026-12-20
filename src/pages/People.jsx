import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UserRound } from "lucide-react";
import { useState } from "react";
import { Button, ConfirmDialog, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { PageHead } from "@/components/ui";
import { Pager, QueryState, SearchBox, useFilters } from "@/components/list";
import { PersonDialog, PEOPLE_MESSAGES } from "@/components/PersonDialog";

const LIMIT = 20;

export default function People() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const manage = can("content.edit");
  const query = { search: f.get("search"), page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["people", query], queryFn: () => api.people.list(query), placeholderData: keepPreviousData });
  const open = useMutation({ mutationFn: (id) => api.people.get(id), onSuccess: setEdit, onError: (e) => toast(errMsg(e, PEOPLE_MESSAGES), "bad") });
  const items = q.data?.items ?? [];
  return (
    <>
      <PageHead title="People" sub="Cast and crew. One record per person, reused across titles." actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New person</Button>} />
      <div className="mb-4"><SearchBox label="Search people" value={f.get("search")} onChange={(v) => f.set("search", v)} /></div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: f.get("search") ? "No one matches" : "No people yet", text: f.get("search") ? "Try another spelling." : "Add actors and crew here, then credit them on titles." }}>
        <Table caption="People" tableClassName="min-w-[34rem]">
          <THead><Th>Name</Th><Th>Credits</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {items.map((person) => (
              <Tr key={person.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    {person.photoUrl ? <img src={person.photoUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-dim"><UserRound className="size-5" aria-hidden /></span>}
                    <div className="min-w-0"><p className="font-medium">{person.name}</p>{person.bio && <p className="max-w-md truncate text-xs text-dim">{person.bio}</p>}</div>
                  </div>
                </Td>
                <Td className="tabular-nums text-muted">{person.creditCount ?? 0}</Td>
                <Td className="whitespace-nowrap text-right">{manage && <><Button variant="secondary" size="sm" className="mr-2" aria-label={`Edit ${person.name}`} onClick={() => open.mutate(person.id)}>Edit</Button><Button variant="danger" size="sm" aria-label={`Delete ${person.name}`} onClick={() => setDel(person)}>Delete</Button></>}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
      </QueryState>
      {edit !== undefined && <PersonDialog key={edit?.id ?? "new"} person={edit} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="A person who is credited on a title cannot be deleted." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.people.remove(del.id); } catch (e) { throw new Error(errMsg(e, PEOPLE_MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: ["people"] }); toast("Deleted"); }} />
    </>
  );
}
