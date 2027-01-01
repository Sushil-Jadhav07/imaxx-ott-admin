/** Subscription plans (/admin/plans). Prices are in rupees. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Select, Switch, Table, Td, Textarea, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, money, useStaff } from "@/lib/client";
import { newPlanBody, planChanges, planErrors, planForm } from "@/lib/billingForm";
import { PLAN_PERIODS, VIDEO_QUALITIES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, Pager, QueryState, usePage } from "@/components/list";
import { MoveButtons, moved } from "@/components/MoveButtons";
import { useFormErrors } from "@/components/useFormErrors";

const MESSAGES = {
  CODE_TAKEN: "Another plan already uses this code.",
  PLAN_IN_USE: "Someone has subscribed to this plan, so it cannot be deleted. Turn off Active instead.",
  ORDER_MISMATCH: "The list changed in the meantime. It was reloaded; try the move again.",
};
const FIELDS = ["code", "name", "description", "features", "period", "price", "originalPrice", "maxScreens", "maxQuality", "maxDownloads", "google", "apple"];
const KEY = ["plans"];
const periodText = Object.fromEntries(PLAN_PERIODS.map(([v, , text]) => [v, text]));
const periodName = Object.fromEntries(PLAN_PERIODS.map(([v, label]) => [v, label]));

function PlanDialog({ plan, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => planForm(plan));
  const form = useFormErrors({ fields: FIELDS, messages: MESSAGES, codeFields: { CODE_TAKEN: "code" } });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: async () => {
      if (!plan) return api.plans.create(newPlanBody(v));
      const changes = planChanges(plan, v);
      return Object.keys(changes).length ? api.plans.update(plan.id, changes) : plan;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast(plan ? "Plan saved" : "Plan added"); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(planErrors(v))) save.mutate(); };
  const input = (k, label, props = {}, hint, className) => <Field label={label} hint={hint} error={form.errors[k]} className={className}>{(p) => <Input {...p} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;
  return (
    <Dialog open onClose={onClose} title={plan ? `Edit ${plan.name}` : "New plan"} description={plan ? "Price changes apply to new purchases only." : undefined} className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="plan-form" loading={save.isPending}>Save</Button></>}>
      <form id="plan-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          {input("name", "Name", { autoFocus: true, maxLength: 60 })}
          {input("code", "Code", { maxLength: 40 }, "For example premium-monthly")}
          <Field label="Billing period" error={form.errors.period}>{(p) => <Select {...p} value={v.period} onChange={set("period")} options={PLAN_PERIODS.map(([value, label]) => ({ value, label }))} />}</Field>
          {input("price", "Price (₹)", { inputMode: "decimal" })}
          {input("originalPrice", "Original price (₹, optional)", { inputMode: "decimal" }, "Shown struck through")}
          {input("maxScreens", "Screens at once", { inputMode: "numeric" }, plan ? "1 to 10" : "1 to 10. Empty = server default")}
          <Field label="Best video quality" error={form.errors.maxQuality}>{(p) => <Select {...p} value={v.maxQuality} onChange={set("maxQuality")} options={[...(plan ? [] : [{ value: "", label: "Server default" }]), ...VIDEO_QUALITIES.map((q) => ({ value: q, label: q }))]} />}</Field>
          {input("maxDownloads", "Most downloads", { inputMode: "numeric" }, plan ? "0 to 100" : "0 to 100. Empty = server default")}
          <Field label="Description (optional)" error={form.errors.description} className="sm:col-span-2">{(p) => <Textarea {...p} maxLength={300} value={v.description} onChange={(e) => set("description")(e.target.value)} />}</Field>
          <Field label="Features (optional)" hint="One per line, up to 10" error={form.errors.features} className="sm:col-span-2">{(p) => <Textarea {...p} value={v.features} onChange={(e) => set("features")(e.target.value)} />}</Field>
          {input("google", "Google Play product id (optional)", { maxLength: 100 })}
          {input("apple", "Apple product id (optional)", { maxLength: 100 })}
        </div>
        <Switch label="Downloads allowed" checked={v.downloadsAllowed} onChange={set("downloadsAllowed")} />
        <Switch label="Shows ads" description="Turn off for an ad-free plan" checked={v.hasAds} onChange={set("hasAds")} />
        <Switch label="Active" description="Apps offer active plans only" checked={v.isActive} onChange={set("isActive")} />
      </form>
    </Dialog>
  );
}

export default function Plans() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast();
  const manage = can("plans.manage");
  const [edit, setEdit] = useState(undefined); const [del, setDel] = useState(null);
  const q = useQuery({ queryKey: KEY, queryFn: async () => asList(await api.plans.list()) });
  const items = q.data ?? [];
  const pg = usePage(items);
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const patch = useMutation({
    mutationFn: ({ id, isActive }) => api.plans.update(id, { isActive }),
    onSuccess: (_d, x) => toast(x.isActive ? "Activated" : "Deactivated"),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: refresh,
  });
  const reorder = useMutation({
    mutationFn: (next) => api.plans.reorder(next.map((x) => x.id)),
    onMutate: (next) => qc.setQueryData(KEY, next),
    onError: (e) => toast(errMsg(e, MESSAGES), "bad"),
    onSettled: refresh,
  });
  return (
    <>
      <PageHead title="Plans" sub="Subscription plans, in the order the apps show them. Prices are in rupees." actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New plan</Button>} />
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No plans yet", text: "Add the first plan." }}>
        <Table caption="Plans" tableClassName="min-w-[52rem]">
          <THead>{manage && <Th className="w-20">Order</Th>}<Th>Plan</Th><Th>Price</Th><Th>Includes</Th><Th className="text-right">Subscribers</Th><Th>Active</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {pg.rows.map((plan, j) => (
              <Tr key={plan.id}>
                {manage && <Td><MoveButtons name={plan.name} index={pg.offset + j} count={items.length} disabled={reorder.isPending} onMove={(by) => reorder.mutate(moved(items, pg.offset + j, by))} /></Td>}
                <Td><p className="font-medium">{plan.name}</p><p className="text-xs text-dim">{plan.code}</p>{plan.description && <p className="max-w-xs truncate text-xs text-dim">{plan.description}</p>}</Td>
                <Td className="whitespace-nowrap">
                  <p className="font-semibold tabular-nums">{money(plan.price)}{plan.originalPrice != null && <s className="ml-2 font-normal text-dim">{money(plan.originalPrice)}</s>}</p>
                  <p className="text-xs text-dim">{periodText[plan.period] ?? plan.period} · {periodName[plan.period] ?? plan.period}</p>
                </Td>
                <Td className="text-muted">
                  <p>{plan.maxScreens} screen{plan.maxScreens === 1 ? "" : "s"}, up to {plan.maxQuality}</p>
                  <span className="mt-0.5 flex flex-wrap gap-1"><Badge tone={plan.hasAds ? "warn" : "ok"}>{plan.hasAds ? "with ads" : "no ads"}</Badge>{plan.downloadsAllowed && <Badge tone="info">{plan.maxDownloads} downloads</Badge>}</span>
                </Td>
                <Td className="text-right tabular-nums">{plan.activeSubscribers ?? "–"}</Td>
                <Td>{manage ? <Switch compact label={`${plan.name} active`} checked={!!plan.isActive} disabled={patch.isPending} onChange={(on) => patch.mutate({ id: plan.id, isActive: on })} /> : <Badge tone={plan.isActive ? "ok" : "neutral"}>{plan.isActive ? "active" : "inactive"}</Badge>}</Td>
                <Td className="whitespace-nowrap text-right">{manage && <><Button variant="secondary" size="sm" className="mr-2" aria-label={`Edit ${plan.name}`} onClick={() => setEdit(plan)}>Edit</Button><Button variant="danger" size="sm" aria-label={`Delete ${plan.name}`} onClick={() => setDel(plan)}>Delete</Button></>}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager {...pg.pager} />
        </Table>
      </QueryState>
      {edit !== undefined && <PlanDialog key={edit?.id ?? "new"} plan={edit} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.name}?`} description="Only a plan nobody has bought can be deleted. Deleting cannot be undone." confirmLabel="Delete" danger
        onConfirm={async () => { try { await api.plans.remove(del.id); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } refresh(); toast("Deleted"); }} />
    </>
  );
}
