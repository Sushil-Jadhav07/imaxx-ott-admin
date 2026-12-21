/** Give a user free access to a plan or a title (POST /admin/users/{id}/entitlements), after a confirm step. */
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button, ConfirmDialog, Field, Input, Notice, Select, Spinner, useToast } from "@/ui";
import { api, errMsg, useStaff } from "@/lib/client";
import { grantBody, grantErrors } from "@/lib/customerForm";
import { ENTITLEMENT_KINDS, PLAN_PERIODS } from "@/contracts";
import { asList, FilterInput } from "@/components/list";
import { useFormErrors } from "@/components/useFormErrors";
import { USER_MESSAGES } from "./messages";

const BLANK = { kind: "subscription", planId: "", title: null, days: "", note: "" };
const periodText = Object.fromEntries(PLAN_PERIODS.map(([v, , text]) => [v, text]));

function TitleSearch({ value, onPick, error }) {
  const [search, setSearch] = useState("");
  const query = { search, limit: 8 };
  const q = useQuery({ queryKey: ["titles", query], queryFn: () => api.titles.list(query), enabled: search.length > 0 });
  const found = q.data?.items ?? [];
  return (
    <div className="grid gap-2 sm:col-span-2">
      <p className="text-[13px] font-medium text-muted">Title</p>
      {value
        ? <p className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">{value.title}</span><span className="text-dim">({value.type}, {value.status})</span><Button size="sm" variant="ghost" onClick={() => onPick(null)}>Change</Button></p>
        : <>
          <FilterInput className="max-w-sm" aria-label="Find a title" placeholder="Find a movie or series…" value={search} onChange={setSearch} />
          {search && q.isFetching && <Spinner />}
          {search && q.isError && <p role="alert" className="text-sm text-bad">{errMsg(q.error)}</p>}
          {search && q.data && (found.length
            ? <ul className="flex flex-wrap gap-2">{found.map((t) => <li key={t.id}><Button size="sm" variant="secondary" onClick={() => { onPick(t); setSearch(""); }}><Plus className="size-4" aria-hidden />{t.title} <span className="font-normal text-muted">({t.type})</span></Button></li>)}</ul>
            : <p className="text-sm text-muted">No title matches “{search}”.</p>)}
        </>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </div>
  );
}

export function GrantForm({ userId, who }) {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(BLANK);
  const [confirm, setConfirm] = useState(false);
  const form = useFormErrors({ fields: ["kind", "planId", "titleId", "days", "note"], messages: USER_MESSAGES });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const seePlans = can("plans.manage");
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => asList(await api.plans.list()), enabled: seePlans });
  const plan = plans.data?.find((p) => p.id === v.planId);
  const key = ["user-action", userId];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const grant = useMutation({
    mutationKey: key,
    mutationFn: () => api.users.grant(userId, grantBody(v)),
    onSettled: () => { qc.invalidateQueries({ queryKey: ["user", userId] }); qc.invalidateQueries({ queryKey: ["users"] }); },
  });
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(grantErrors(v))) setConfirm(true); };
  const days = v.kind !== "purchase" && v.days.trim();
  const what = v.kind === "subscription" ? `the ${plan?.name ?? "chosen"} plan` : v.kind === "rental" ? `a rental of “${v.title?.title}”` : `“${v.title?.title}” as a purchase`;
  const howLong = days ? `for ${days} day${days === "1" ? "" : "s"}` : v.kind === "subscription" ? `for one billing period (${periodText[plan?.period] ?? "as the plan says"})` : v.kind === "rental" ? "for the title's rental window" : "with no end date";

  return (
    <>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kind of access" error={form.errors.kind}>{(p) => <Select {...p} value={v.kind} onChange={(kind) => { form.clear(); setV({ ...BLANK, kind, note: v.note }); }} options={ENTITLEMENT_KINDS.map(([value, label]) => ({ value, label }))} />}</Field>
          {v.kind !== "purchase" && <Field label="Days (optional)" error={form.errors.days} hint={v.kind === "subscription" ? "Empty = one plan period" : "Empty = the title's rental window"}>{(p) => <Input {...p} inputMode="numeric" value={v.days} onChange={(e) => set("days")(e.target.value)} />}</Field>}
          {v.kind === "subscription"
            ? (seePlans
              ? <Field label="Plan" error={form.errors.planId ?? (plans.isError ? errMsg(plans.error) : undefined)}>{(p) => <Select {...p} value={v.planId} onChange={set("planId")} placeholder={plans.isPending ? "Loading…" : "Choose a plan"} options={(plans.data ?? []).map((x) => ({ value: x.id, label: x.isActive ? x.name : `${x.name} (inactive)` }))} />}</Field>
              : <p className="text-sm text-muted sm:col-span-2">Granting a plan needs the plans.manage permission to list the plans.</p>)
            : <TitleSearch value={v.title} onPick={set("title")} error={form.errors.titleId} />}
          <Field label="Note (optional)" error={form.errors.note} hint="Why, for the record" className="sm:col-span-2">{(p) => <Input {...p} maxLength={300} value={v.note} onChange={(e) => set("note")(e.target.value)} />}</Field>
        </div>
        <div><Button type="submit" loading={grant.isPending} disabled={busy || (v.kind === "subscription" && !seePlans)}>Grant access</Button></div>
      </form>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} title="Grant free access?" confirmLabel="Grant access"
        description={confirm ? `${who} gets ${what} ${howLong}, free of charge. You can revoke it later.` : undefined}
        onConfirm={async () => {
          try { await grant.mutateAsync(); } catch (e) { form.fromServer(e); throw new Error(errMsg(e, USER_MESSAGES), { cause: e }); }
          setV(BLANK); toast("Access granted");
        }} />
    </>
  );
}
