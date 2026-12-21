/** Look a user up, then see, grant and revoke their access. Email uses /admin/users/lookup; a phone uses the user search. */
import { useMutation, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, Field, Input, Notice } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { userName, who } from "@/lib/customerForm";
import { USER_STATUSES } from "@/contracts";
import { Card, PageHead } from "@/components/ui";
import { asList, QueryState, useFilters } from "@/components/list";
import { Entitlements } from "@/components/users/Entitlements";
import { GrantForm } from "@/components/users/GrantForm";
import { STATUS_TONE, USER_MESSAGES } from "@/components/users/messages";

const statusLabel = Object.fromEntries(USER_STATUSES);

function Access({ id }) {
  const { can } = useStaff();
  const account = useQuery({ queryKey: ["user", id], queryFn: () => api.users.get(id) });
  const access = useQuery({ queryKey: ["user", id, "entitlements"], queryFn: async () => asList(await api.users.entitlements(id)) });
  const user = account.data?.user;
  return (
    <QueryState query={account}>
      {user && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Card title={userName(user)} actions={<Badge tone={STATUS_TONE[user.status] ?? "neutral"}>{statusLabel[user.status] ?? user.status}</Badge>}>
            <p className="text-sm text-muted">{[user.email, user.phone].filter(Boolean).join(", ") || "No contact details"}</p>
            <Link to={`/users/${user.id}`} className="mt-1 inline-block text-sm text-amber-ink hover:underline">Open the full profile</Link>
          </Card>
          <Card title="Current access">
            <QueryState query={access}>{access.data && <Entitlements userId={id} who={who(user)} items={access.data} />}</QueryState>
          </Card>
          {can("users.manage") && user.status !== "deleted" && <Card title="Grant free access"><GrantForm key={id} userId={id} who={who(user)} /></Card>}
        </div>
      )}
    </QueryState>
  );
}

export default function UserAccess() {
  const f = useFilters();
  const id = f.get("user");
  const [text, setText] = useState(""); const [err, setErr] = useState(""); const [matches, setMatches] = useState(null);
  // Only the user id goes into the address bar, never the email or phone that was typed.
  const select = (userId) => { setMatches(null); f.set("user", userId); };
  const lookup = useMutation({
    mutationFn: async (value) => (value.includes("@") ? [await api.users.lookup(value)] : (await api.users.list({ q: value, limit: 10 })).items),
    onSuccess: (found) => { if (found.length === 1) select(found[0].id); else { setMatches(found); f.set("user", ""); } },
    onError: (e) => { f.set("user", ""); setErr(e.status === 404 ? "No user has this email." : errMsg(e, USER_MESSAGES)); },
  });
  const submit = (e) => {
    e.preventDefault(); setErr(""); setMatches(null);
    const value = text.trim();
    if (value.length < 3) return setErr("Enter an email address or a phone number.");
    lookup.mutate(value);
  };
  return (
    <>
      <PageHead title="User access" sub="Find a user by email or phone, then give or end access." />
      <form onSubmit={submit} noValidate className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Email or phone" className="w-full sm:w-80">{(p) => <Input {...p} maxLength={120} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        <Button type="submit" loading={lookup.isPending}><Search className="size-4" aria-hidden />Find user</Button>
      </form>
      {err && <Notice tone="bad" className="mb-4">{err}</Notice>}
      {matches && (matches.length
        ? <ul className="mb-4 flex flex-wrap gap-2">{matches.map((u) => <li key={u.id}><Button size="sm" variant="secondary" onClick={() => select(u.id)}>{who(u)}</Button></li>)}</ul>
        : <p className="mb-4 text-sm text-muted">No user matches this number.</p>)}
      {id && <Access key={id} id={id} />}
    </>
  );
}
