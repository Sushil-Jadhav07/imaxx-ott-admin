/** Cast and crew: person picker, role, character name (cast only) and order (the order sent is the order shown). */
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Input, Select, Spinner } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { CREDIT_ROLES } from "@/contracts";
import { FilterInput } from "@/components/list";
import { PersonDialog } from "@/components/PersonDialog";

export function Credits({ value, onChange, disabled }) {
  const [search, setSearch] = useState(""); const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ["people", { search, limit: 8 }], queryFn: () => api.people.list({ search, limit: 8 }), enabled: !disabled && search.length > 0 });
  const add = (p) => { onChange([...value, { personId: p.id, name: p.name, role: "cast", characterName: "" }]); setSearch(""); };
  const set = (i, patch) => onChange(value.map((c, n) => (n === i ? { ...c, ...patch } : c)));
  const move = (i, by) => { const next = [...value]; [next[i], next[i + by]] = [next[i + by], next[i]]; onChange(next); };
  const found = q.data?.items ?? [];
  return (
    <div className="grid gap-3">
      {value.length === 0 && <p className="text-sm text-muted">No cast or crew yet.</p>}
      <ol className="grid gap-2">
        {value.map((c, i) => (
          <li key={`${c.personId}-${i}`} className="grid items-center gap-2 rounded-lg border border-line p-2 sm:grid-cols-[minmax(0,1fr)_9rem_minmax(0,1fr)_auto]">
            <p className="truncate text-sm font-medium">{c.name}</p>
            <Select variant="compact" aria-label={`Role of ${c.name}`} disabled={disabled} value={c.role} onChange={(role) => set(i, { role })} options={CREDIT_ROLES.map(([v, label]) => ({ value: v, label }))} />
            {c.role === "cast" ? <Input className="h-9" aria-label={`Character played by ${c.name}`} placeholder="Character name" disabled={disabled} value={c.characterName} onChange={(e) => set(i, { characterName: e.target.value })} /> : <span />}
            {!disabled && (
              <div className="flex justify-end">
                <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" aria-hidden /></Button>
                <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Move ${c.name} down`} disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" aria-hidden /></Button>
                <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Remove ${c.name}`} onClick={() => onChange(value.filter((_, n) => n !== i))}><Trash2 className="size-4" aria-hidden /></Button>
              </div>
            )}
          </li>
        ))}
      </ol>
      {!disabled && (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <FilterInput className="max-w-sm" aria-label="Find a person to credit" placeholder="Find a person to credit…" value={search} onChange={setSearch} />
            <Button variant="secondary" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />New person</Button>
          </div>
          {search && q.isFetching && <Spinner />}
          {search && q.isError && <p role="alert" className="text-sm text-bad">{errMsg(q.error)}</p>}
          {search && q.data && (found.length
            ? <ul className="flex flex-wrap gap-2">{found.map((p) => <li key={p.id}><Button size="sm" variant="secondary" onClick={() => add(p)}><Plus className="size-4" aria-hidden />{p.name}</Button></li>)}</ul>
            : <p className="text-sm text-muted">No one called “{search}”. Use “New person”.</p>)}
        </div>
      )}
      {creating && <PersonDialog initialName={search} onClose={() => setCreating(false)} onSaved={add} />}
    </div>
  );
}
