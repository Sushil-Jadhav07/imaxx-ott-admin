import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { Card, PageHead } from "@/components/ui";
import { asList, QueryState } from "@/components/list";

const MESSAGES = {
  SYSTEM_ROLE: "The Super Admin role cannot be changed or deleted.",
  CANNOT_GRANT_PERMISSION: "You can only add permissions that you hold yourself.",
  ROLE_NAME_TAKEN: "Another role already has this name.",
  ROLE_IN_USE: "Staff still have this role. Move them to another role (Staff page) before deleting it.",
  ROLE_NOT_FOUND: "This role no longer exists. Refresh the page.",
};
/** The only system role is Super Admin, which the API never lets anyone change or delete. */
const isSystem = (r) => !!r?.isSystem;

function RoleDialog({ role, groups, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast(); const { can } = useStaff();
  const readOnly = !can("roles.manage") || isSystem(role);
  const [name, setName] = useState(role?.name ?? ""); const [description, setDescription] = useState(role?.description ?? "");
  const [picked, setPicked] = useState(() => new Set(role?.permissions ?? [])); const [err, setErr] = useState("");
  const all = picked.has("*");
  const save = useMutation({
    mutationFn: () => {
      const permissions = [...picked];
      if (!role) return api.roles.create({ name: name.trim(), description: description.trim(), permissions });
      const same = permissions.length === role.permissions.length && permissions.every((p) => role.permissions.includes(p));
      return api.roles.update(role.id, {
        ...(name.trim() !== role.name && { name: name.trim() }),
        ...(description.trim() !== (role.description ?? "") && { description: description.trim() }),
        ...(!same && { permissions }),
      });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["roles"] }); toast(role ? "Role saved" : "Role created"); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const toggle = (key, on) => setPicked((s) => { const n = new Set(s); if (on) n.add(key); else n.delete(key); return n; });
  return (
    <Dialog open onClose={onClose} className="w-[min(46rem,calc(100vw-2rem))]" title={role ? role.name : "New role"} description={isSystem(role) ? "Super Admin has every permission and cannot be changed." : undefined}
      footer={readOnly ? <Button variant="secondary" onClick={onClose}>Close</Button> : <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={() => { setErr(""); if (!name.trim()) return setErr("Enter a role name."); save.mutate(); }}>{role ? "Save role" : "Create role"}</Button></>}>
      <div className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">{(p) => <Input {...p} value={name} disabled={readOnly} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Description">{(p) => <Input {...p} value={description} disabled={readOnly} onChange={(e) => setDescription(e.target.value)} />}</Field>
        </div>
        {groups.map((g) => (
          <fieldset key={g.group} className="rounded-lg border border-line p-3">
            <legend className="px-1 text-sm font-semibold">{g.group}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {g.permissions.map((p) => {
                const checked = all || picked.has(p.key);
                const cannotAdd = !checked && !can(p.key);
                return (
                  <label key={p.key} className={`flex items-start gap-2 text-sm ${readOnly || cannotAdd ? "opacity-60" : "cursor-pointer"}`}>
                    <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-amber)]" checked={checked} disabled={readOnly || cannotAdd} onChange={(e) => toggle(p.key, e.target.checked)} />
                    <span>{p.label}<span className="block text-xs text-dim">{p.key}{cannotAdd && !readOnly ? " · you do not hold this" : ""}</span></span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </Dialog>
  );
}

export default function Roles() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const roles = useQuery({ queryKey: ["roles"], queryFn: async () => asList(await api.roles.list()) });
  const perms = useQuery({ queryKey: ["permissions"], queryFn: async () => asList(await api.permissions()), staleTime: 5 * 60_000 });
  const manage = can("roles.manage");
  const items = roles.data ?? [];
  return (
    <>
      <PageHead title="Roles" sub="What each role may see and do." actions={manage && <Button disabled={!perms.data} onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New role</Button>} />
      {perms.isError && <Notice tone="bad" title="Could not load the permission list" className="mb-4">{errMsg(perms.error)}</Notice>}
      <QueryState query={roles} isEmpty={!items.length} empty={{ title: "No roles", text: "Create the first role." }}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((r) => (
            <Card key={r.id} title={r.name} actions={isSystem(r) ? <Badge tone="amber">System</Badge> : <Badge>{r.staffCount ?? 0} staff</Badge>} className="flex flex-col">
              <p className="mb-2 text-sm text-muted">{r.description || "No description"}</p>
              <p className="mb-4 text-xs text-dim">{r.permissions.includes("*") ? "Every permission" : `${r.permissions.length} permissions`}</p>
              <div className="mt-auto flex gap-2">
                <Button variant="secondary" size="sm" disabled={!perms.data} onClick={() => setEdit(r)} aria-label={`${manage && !isSystem(r) ? "Edit" : "View"} ${r.name}`}>{manage && !isSystem(r) ? "Edit" : "View"}</Button>
                {manage && !isSystem(r) && <Button variant="danger" size="sm" onClick={() => setDel(r)} aria-label={`Delete ${r.name}`}>Delete</Button>}
              </div>
            </Card>
          ))}
        </div>
      </QueryState>
      {edit !== undefined && perms.data && <RoleDialog key={edit?.id ?? "new"} role={edit} groups={perms.data} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="Only a role with no staff can be deleted." confirmLabel="Delete role" danger
        onConfirm={async () => { try { await api.roles.remove(del.id); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: ["roles"] }); toast("Role deleted"); }} />
    </>
  );
}
