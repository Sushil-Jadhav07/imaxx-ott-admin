import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { Button, ConfirmDialog, KebabMenu, Table, Td, Th, THead, Tr, useToast } from "@/ui";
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
  const most = Math.max(0, ...items.map((p) => Number(p.creditCount) || 0));
  return (
    <>
      <PageHead title="People" sub="Cast and crew. One record per person, reused across titles." actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New person</Button>} />
      <div className="mb-4 rounded-2xl border border-line bg-surface p-4"><SearchBox label="Search people" className="sm:w-96 [&_input]:bg-surface-2" value={f.get("search")} onChange={(v) => f.set("search", v)} /></div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: f.get("search") ? "No one matches" : "No people yet", text: f.get("search") ? "Try another spelling." : "Add actors and crew here, then credit them on titles." }}>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <Table caption="People" className="rounded-none border-0" tableClassName="min-w-[34rem]">
            <THead><Th className="pl-4">Name</Th><Th className="w-28 text-right">Credits</Th><Th className="w-14"><span className="sr-only">Actions</span></Th></THead>
            <tbody>
              {items.map((person) => {
                const credits = Number(person.creditCount) || 0;
                return (
                  <Tr key={person.id}>
                    <Td className="py-3 pl-4">
                      <div className="flex items-center gap-3">
                        {person.photoUrl ? <img src={person.photoUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-dim"><UserRound className="size-5" aria-hidden /></span>}
                        <div className="min-w-0"><p className="font-semibold">{person.name}</p>{person.bio && <p className="max-w-md truncate text-xs text-dim">{person.bio}</p>}</div>
                      </div>
                    </Td>
                    <Td className={`text-right font-semibold tabular-nums ${credits === 0 ? "font-normal text-dim" : credits === most ? "text-amber-ink" : ""}`}>{credits}</Td>
                    <Td className="pr-4 text-right">{manage && <KebabMenu label={`Actions for ${person.name}`} items={[
                      { label: "Edit", icon: <Pencil aria-hidden />, onSelect: () => open.mutate(person.id) },
                      { label: "Delete", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setDel(person) },
                    ]} />}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
          <Pager footer page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </div>
      </QueryState>
      {edit !== undefined && <PersonDialog key={edit?.id ?? "new"} person={edit} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="A person who is credited on a title cannot be deleted." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.people.remove(del.id); } catch (e) { throw new Error(errMsg(e, PEOPLE_MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: ["people"] }); toast("Deleted"); }} />
    </>
  );
}
