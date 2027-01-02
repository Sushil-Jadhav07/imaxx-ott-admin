/** Settings → Avatars: the profile pictures the apps offer. Reading needs settings.view or settings.manage, changing settings.manage. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, KebabMenu, Notice, Switch, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { changedFields } from "@/lib/rules";
import { QueryState, asList } from "@/components/list";
import { ImageField } from "@/components/ImageField";
import { MoveButtons, moved } from "@/components/MoveButtons";

const KEY = ["avatars"];
const MESSAGES = {
  AVATAR_IN_USE: "Profiles still use this avatar, so it cannot be deleted. Hide it instead: it leaves the picker, and profiles that have it keep it.",
  AVATAR_KEY_TAKEN: "An avatar with this key already exists.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
};

const blank = { name: "", group: "Classic", imageUrl: "", isKids: false, isActive: true };
const toForm = (a) => ({ name: a.name, group: a.group, imageUrl: a.imageUrl ?? "", isKids: a.isKids, isActive: a.isActive });
const toBody = (v) => ({ name: v.name.trim(), group: v.group.trim() || "Classic", imageUrl: v.imageUrl || null, isKids: v.isKids, isActive: v.isActive });

function Picture({ avatar, className = "size-16" }) {
  return avatar.imageUrl
    ? <img src={avatar.imageUrl} alt="" className={`${className} shrink-0 rounded-full object-cover ${avatar.isActive ? "" : "opacity-50 grayscale"}`} />
    : (
      <span aria-hidden title="No picture yet: the apps draw their built-in one for this key" className={`${className} grid shrink-0 place-items-center rounded-full border border-dashed border-line bg-surface-2 text-dim`}>
        <UserRound className="size-1/2" />
      </span>
    );
}

function EditDialog({ avatar, groups, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => (avatar ? toForm(avatar) : blank));
  const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      const body = toBody(v);
      if (!avatar) return api.avatars.create(body);
      const changes = changedFields(toBody(toForm(avatar)), body);
      return Object.keys(changes).length ? api.avatars.update(avatar.id, changes) : avatar;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast(avatar ? "Saved" : "Avatar added"); onClose(); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const submit = (e) => { e.preventDefault(); setErr(""); if (!v.name.trim()) return setErr("Enter a name."); save.mutate(); };
  return (
    <Dialog open onClose={onClose} title={avatar ? `Edit ${avatar.name}` : "New avatar"}
      description={avatar ? <>Key <code className="rounded bg-surface-3 px-1">{avatar.key}</code> stays the same: profiles store it.</> : "A key (avatar_13, avatar_14 …) is given automatically."}
      className="w-[min(36rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="avatar-form" loading={save.isPending}>{avatar ? "Save changes" : "Add avatar"}</Button></>}>
      <form id="avatar-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
        {err && <Notice tone="bad" className="sm:col-span-2">{err}</Notice>}
        <ImageField variant="tile" label="Picture" kind="avatar" value={v.imageUrl} onChange={set("imageUrl")} hint="Square. Without one, the apps draw their built-in picture for this key." />
        <div className="grid content-start gap-4">
          <Field label="Name">{(p) => <Input {...p} autoFocus maxLength={60} placeholder="Gold star" value={v.name} onChange={(e) => set("name")(e.target.value)} />}</Field>
          <Field label="Group" hint="Avatars are shown in groups in the picker">
            {(p) => <Input {...p} maxLength={40} list="avatar-groups" placeholder="Classic" value={v.group} onChange={(e) => set("group")(e.target.value)} />}
          </Field>
          <datalist id="avatar-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
          <Switch label="Suggested for kids profiles" checked={v.isKids} onChange={set("isKids")} />
          <Switch label={v.isActive ? "Shown in the picker" : "Hidden"} description="Hidden avatars stay on profiles that already use them" checked={v.isActive} onChange={set("isActive")} />
        </div>
      </form>
    </Dialog>
  );
}

export function AvatarsPanel({ manage }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const q = useQuery({ queryKey: KEY, queryFn: async () => asList(await api.avatars.list()) });
  const items = q.data ?? [];
  const groups = [...new Set(items.map((a) => a.group))];
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const patch = useMutation({
    mutationFn: ({ id, ...b }) => api.avatars.update(id, b),
    onSuccess: (_d, x) => toast(x.isActive ? "Shown in the picker" : "Hidden from the picker"),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  const reorder = useMutation({
    mutationFn: (next) => api.avatars.reorder(next.map((a) => a.id)),
    onMutate: (next) => qc.setQueryData(KEY, next),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted">
          The pictures viewers choose for their profiles, in this order, on phones, TVs and the website. Avatars without a picture are the
          built-in ones the apps draw; upload a picture to replace one everywhere. Changes reach the apps within about a minute.
        </p>
        {manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New avatar</Button>}
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No avatars yet", text: "Add the first avatar." }}>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((a, i) => (
            <li key={a.id} className={`flex items-center gap-3 rounded-xl border bg-surface p-3 shadow-card ${a.isActive ? "border-line" : "border-line-soft"}`}>
              <Picture avatar={a} />
              <div className="min-w-0 flex-1">
                <p className={`truncate font-semibold ${a.isActive ? "" : "text-muted"}`}>{a.name}</p>
                <p className="truncate font-mono text-xs text-dim">{a.key}</p>
                <span className="mt-1 flex flex-wrap gap-1">
                  <Badge tone="neutral">{a.group}</Badge>
                  {a.isKids && <Badge tone="info">kids</Badge>}
                  {!a.isActive && <Badge tone="warn">hidden</Badge>}
                  {!a.imageUrl && <Badge tone="neutral">built-in</Badge>}
                </span>
              </div>
              {manage && (
                <div className="flex items-center">
                  <MoveButtons name={a.name} index={i} count={items.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate(moved(items, i, by))} />
                  <KebabMenu label={`Actions for ${a.name}`} items={[
                    { label: "Edit", icon: <Pencil aria-hidden />, onSelect: () => setEdit(a) },
                    { label: a.isActive ? "Hide from picker" : "Show in picker", icon: a.isActive ? <EyeOff aria-hidden /> : <Eye aria-hidden />, disabled: patch.isPending, onSelect: () => patch.mutate({ id: a.id, isActive: !a.isActive }) },
                    { label: "Delete", icon: <Trash2 aria-hidden />, danger: true, separator: true, onSelect: () => setDel(a) },
                  ]} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </QueryState>
      {edit !== undefined && <EditDialog key={edit?.id ?? "new"} avatar={edit} groups={groups} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="Only avatars no profile uses can be deleted. This cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.avatars.remove(del.id); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: KEY }); toast("Avatar deleted"); }} />
    </>
  );
}
