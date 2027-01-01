import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Select, statusTone, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, useStaff } from "@/lib/client";
import { PageHead } from "@/components/ui";
import { asList, PAGE_SIZE, Pager, QueryState, SearchBox, useFilters } from "@/components/list";

const MESSAGES = {
  SUPER_ADMIN_ONLY: "Only a Super Admin can assign the Super Admin role or change another Super Admin.",
  SELF_CHANGE_NOT_ALLOWED: "You cannot change your own role or status.",
  LAST_SUPER_ADMIN: "This is the last active Super Admin, so it cannot be demoted or disabled.",
  EMAIL_TAKEN: "A staff account with this email already exists.",
  INVITE_ALREADY_ACCEPTED: "This person already set their password, so there is no invite to resend.",
  STAFF_NOT_FOUND: "This staff account no longer exists. Refresh the list.",
  ROLE_NOT_FOUND: "That role no longer exists. Refresh the page.",
};
const LIMIT = PAGE_SIZE;

function InviteDialog({ open, onClose, roles }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [email, setEmail] = useState(""); const [name, setName] = useState(""); const [roleId, setRoleId] = useState("");
  const [err, setErr] = useState(""); const [done, setDone] = useState(null);
  const invite = useMutation({
    mutationFn: () => api.staff.invite({ email: email.trim(), name: name.trim(), roleId }),
    onSuccess: (d) => { setDone(d); qc.invalidateQueries({ queryKey: ["staff"] }); if (d.inviteSent) toast("Invite sent"); },
    onError: (e) => setErr(errMsg(e, MESSAGES)),
  });
  const close = () => { setEmail(""); setName(""); setRoleId(""); setErr(""); setDone(null); onClose(); };
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !name.trim() || !roleId) return setErr("Enter an email, a name and a role.");
    invite.mutate();
  };
  return (
    <Dialog open={open} onClose={close} title="Invite staff" description="No password is entered here. They set their own with Forgot / set password."
      footer={done ? <Button onClick={close}>Done</Button> : <><Button variant="ghost" onClick={close}>Cancel</Button><Button type="submit" form="invite-form" loading={invite.isPending}>Send invite</Button></>}>
      {done ? (
        done.inviteSent
          ? <Notice tone="ok" title="Invite sent">{done.email} got an email. They open this dashboard and use “Forgot / set password”.</Notice>
          : <Notice tone="warn" title="Account created, but the invite email was not sent">Open {done.email} in the list and use “Resend invite”.</Notice>
      ) : (
        <form id="invite-form" onSubmit={submit} noValidate className="grid gap-4">
          {err && <Notice tone="bad">{err}</Notice>}
          <Field label="Work email">{(p) => <Input {...p} type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          <Field label="Name">{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Role">{(p) => <Select {...p} value={roleId} onChange={setRoleId} placeholder="Choose a role" options={roles.map((r) => ({ value: r.id, label: r.name }))} />}</Field>
        </form>
      )}
    </Dialog>
  );
}

function ManageDialog({ person, onClose, roles }) {
  const qc = useQueryClient(); const { toast } = useToast(); const { can, me } = useStaff();
  const [name, setName] = useState(person.name); const [roleId, setRoleId] = useState(person.role.id); const [status, setStatus] = useState(person.status);
  const [err, setErr] = useState(""); const [ask, setAsk] = useState(null);
  const manage = can("staff.manage"); const self = person.id === me.id;
  const refresh = () => qc.invalidateQueries({ queryKey: ["staff"] });
  const changes = { ...(name.trim() !== person.name && { name: name.trim() }), ...(roleId !== person.role.id && { roleId }), ...(status !== person.status && { status }) };
  const save = useMutation({ mutationFn: () => api.staff.update(person.id, changes), onSuccess: () => { refresh(); toast("Saved"); onClose(); }, onError: (e) => setErr(errMsg(e, MESSAGES)) });
  const act = (run, done) => async () => { setErr(""); try { const d = await run(); refresh(); toast(done(d)); } catch (e) { setErr(errMsg(e, MESSAGES)); } };
  const resend = act(() => api.staff.resendInvite(person.id), (d) => (d.inviteSent ? "Invite sent again" : "The server could not send the email"));
  const actions = {
    reset2fa: { title: `Reset 2FA for ${person.name}?`, description: "Use this when they lost their phone. It also signs them out.", label: "Reset 2FA", run: () => api.staff.reset2fa(person.id), done: "2FA reset" },
    revoke: { title: `Sign ${person.name} out everywhere?`, description: "All their sessions end now. They can sign in again.", label: "Revoke sessions", run: () => api.staff.revokeSessions(person.id), done: "Sessions revoked" },
  };
  const a = ask && actions[ask];
  return (
    <>
      <Dialog open onClose={onClose} title={person.name} description={person.email}
        footer={<><Button variant="ghost" onClick={onClose}>Close</Button>{manage && <Button loading={save.isPending} disabled={!Object.keys(changes).length || !name.trim()} onClick={() => { setErr(""); save.mutate(); }}>Save changes</Button>}</>}>
        <div className="grid gap-4">
          {err && <Notice tone="bad">{err}</Notice>}
          {self && <Notice tone="info">This is your account. Nobody can change their own role or status.</Notice>}
          <Field label="Name">{(p) => <Input {...p} value={name} disabled={!manage} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Role">{(p) => <Select {...p} value={roleId} disabled={!manage || self} onChange={setRoleId} options={roles.length ? roles.map((r) => ({ value: r.id, label: r.name })) : [{ value: person.role.id, label: person.role.name }]} />}</Field>
          <Field label="Status" hint="Disabling signs them out everywhere at once. Staff are never deleted.">{(p) => <Select {...p} value={status} disabled={!manage || self} onChange={setStatus} options={[{ value: "active", label: "Active" }, { value: "disabled", label: "Disabled" }]} />}</Field>
          {manage && (
            <div className="flex flex-wrap gap-2 border-t border-line-soft pt-4">
              {person.invitePending && <Button variant="secondary" size="sm" onClick={resend}>Resend invite</Button>}
              <Button variant="secondary" size="sm" disabled={!person.twoFactorEnabled} onClick={() => setAsk("reset2fa")}>Reset 2FA</Button>
              <Button variant="secondary" size="sm" onClick={() => setAsk("revoke")}>Revoke sessions</Button>
            </div>
          )}
        </div>
      </Dialog>
      <ConfirmDialog open={!!a} onClose={() => setAsk(null)} title={a?.title ?? ""} description={a?.description} confirmLabel={a?.label} danger
        onConfirm={async () => { try { await a.run(); refresh(); toast(a.done); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } }} />
    </>
  );
}

export default function Staff() {
  const { can } = useStaff(); const f = useFilters();
  const [invite, setInvite] = useState(false); const [picked, setPicked] = useState(null);
  const query = { search: f.get("search"), status: f.get("status"), roleId: f.get("roleId"), page: f.page, limit: LIMIT };
  const q = useQuery({ queryKey: ["staff", query], queryFn: () => api.staff.list(query), placeholderData: keepPreviousData });
  const roles = useQuery({ queryKey: ["roles"], queryFn: async () => asList(await api.roles.list()) });
  const roleList = roles.data ?? [];
  const items = q.data?.items ?? [];
  return (
    <>
      <PageHead title="Staff" sub="People who can sign in to this dashboard." actions={can("staff.manage") && <Button onClick={() => setInvite(true)}><UserPlus className="size-4" aria-hidden />Invite staff</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search name or email" value={f.get("search")} onChange={(v) => f.set("search", v)} />
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "disabled", label: "Disabled" }]} />
        <Select variant="filter" aria-label="Role" value={f.get("roleId")} onChange={(v) => f.set("roleId", v)} options={[{ value: "", label: "All roles" }, ...roleList.map((r) => ({ value: r.id, label: r.name }))]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No staff match", text: "Change the search or the filters." }}>
        <Table caption="Staff">
          <THead><Th>Name</Th><Th>Role</Th><Th>Status</Th><Th>2FA</Th><Th>Last sign-in</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {items.map((s) => (
              <Tr key={s.id}>
                <Td><p className="font-medium">{s.name}</p><p className="text-xs text-dim">{s.email}</p></Td>
                <Td>{s.role.name}</Td>
                <Td><span className="flex flex-wrap gap-1"><Badge tone={statusTone(s.status)}>{s.status}</Badge>{s.invitePending && <Badge tone="warn">invite pending</Badge>}</span></Td>
                <Td>{s.twoFactorEnabled ? <Badge tone="ok">on</Badge> : <span className="text-dim">off</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(s.lastLoginAt) || "Never"}</Td>
                <Td className="text-right"><Button variant="secondary" size="sm" onClick={() => setPicked(s)} aria-label={`Manage ${s.name}`}>Manage</Button></Td>
              </Tr>
            ))}
          </tbody>
          <Pager page={f.page} limit={LIMIT} total={q.data?.total} onPage={(p) => f.set("page", p)} />
        </Table>
      </QueryState>
      <InviteDialog open={invite} onClose={() => setInvite(false)} roles={roleList} />
      {picked && <ManageDialog key={picked.id} person={items.find((s) => s.id === picked.id) ?? picked} roles={roleList} onClose={() => setPicked(null)} />}
    </>
  );
}
