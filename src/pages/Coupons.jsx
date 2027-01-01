/** Coupons, free trials and intro offers (/admin/coupons). The API has no delete: a coupon is deactivated. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, Notice, Select, Switch, Table, Td, Th, THead, Tr, useToast } from "@/ui";
import { api, errMsg, fmtDateTime, money, useStaff } from "@/lib/client";
import { couponChanges, couponErrors, couponForm, newCouponBody } from "@/lib/billingForm";
import { COUPON_TYPES } from "@/contracts";
import { PageHead } from "@/components/ui";
import { asList, Pager, QueryState, SearchBox, useFilters, usePage } from "@/components/list";
import { ChipPicker } from "@/components/content/ChipPicker";
import { useFormErrors } from "@/components/useFormErrors";

const MESSAGES = { CODE_TAKEN: "This coupon code already exists." };
const FIELDS = ["code", "type", "description", "value", "planIds", "startsAt", "endsAt", "maxRedemptions", "maxPerUser"];
const VALUE = { percent: ["Percent off", "1 to 100"], amount: ["Rupees off (₹)", undefined], free_trial: ["Free days", "1 to 90"] };
const offer = (c) => (c.type === "percent" ? `${c.value}% off` : c.type === "amount" ? `${money(c.value)} off` : `${c.value} days free`);

/** plans: the plans query, or null when this role may not list plans (the coupon keeps the plans it has). */
function CouponDialog({ coupon, plans, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => couponForm(coupon));
  const form = useFormErrors({ fields: FIELDS, messages: MESSAGES, codeFields: { CODE_TAKEN: "code" } });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: async () => {
      if (!coupon) return api.coupons.create(newCouponBody(v));
      const changes = couponChanges(coupon, v);
      return Object.keys(changes).length ? api.coupons.update(coupon.id, changes) : coupon;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["coupons"] }); toast(coupon ? "Coupon saved" : "Coupon added"); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(couponErrors(v, !coupon))) save.mutate(); };
  const input = (k, label, props = {}, hint) => <Field label={label} hint={hint} error={form.errors[k]}>{(p) => <Input {...p} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;
  return (
    <Dialog open onClose={onClose} title={coupon ? `Edit ${coupon.code}` : "New coupon"} description={coupon ? "The code and the type cannot be changed." : "Coupons cannot be deleted later, only deactivated."} className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="coupon-form" loading={save.isPending}>Save</Button></>}>
      <form id="coupon-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          {input("code", "Code", { autoFocus: !coupon, disabled: !!coupon, maxLength: 40 }, coupon ? undefined : "Saved in capital letters")}
          <Field label="Type" error={form.errors.type}>{(p) => <Select {...p} disabled={!!coupon} value={v.type} onChange={set("type")} options={COUPON_TYPES.map(([value, label]) => ({ value, label }))} />}</Field>
          {input("value", VALUE[v.type][0], { inputMode: "decimal" }, VALUE[v.type][1])}
          {input("description", "Description (optional)", { maxLength: 200 })}
          {input("startsAt", "Starts (optional)", { type: "datetime-local" }, "India time")}
          {input("endsAt", "Ends (optional)", { type: "datetime-local" }, "India time")}
          {input("maxRedemptions", "Total uses", { inputMode: "numeric" }, "Empty = unlimited")}
          {input("maxPerUser", "Uses per user", { inputMode: "numeric" }, coupon ? "1 to 100" : "1 to 100. Empty = server default")}
        </div>
        {plans
          ? <ChipPicker label="Plans it works on" options={(plans.data ?? []).map((p) => ({ value: p.id, label: p.name }))} value={v.planIds} onChange={set("planIds")} error={form.errors.planIds ?? (plans.isError ? errMsg(plans.error) : undefined)} hint="None chosen = every plan" empty={plans.isPending ? "Loading…" : "No plans yet: it works on every plan."} />
          : <p className="text-sm text-muted">Your role cannot list plans, so the plans of this coupon are left as they are.</p>}
        <Switch label="First-time subscribers only" description="An intro offer: only users who never subscribed before" checked={v.firstTimeOnly} onChange={set("firstTimeOnly")} />
        {!coupon && <Switch label="Active" description="Inactive coupons cannot be used" checked={v.isActive} onChange={set("isActive")} />}
      </form>
    </Dialog>
  );
}

export default function Coupons() {
  const { can } = useStaff(); const qc = useQueryClient(); const { toast } = useToast(); const f = useFilters();
  const manage = can("coupons.manage"); const seePlans = can("plans.manage");
  const [edit, setEdit] = useState(undefined); const [toggle, setToggle] = useState(null);
  const query = { search: f.get("search"), status: f.get("status") };
  const filtered = Object.values(query).some(Boolean);
  const q = useQuery({ queryKey: ["coupons", query], queryFn: async () => asList(await api.coupons.list(query)) });
  const items = q.data ?? [];
  const pg = usePage(items);
  const plans = useQuery({ queryKey: ["plans"], queryFn: async () => asList(await api.plans.list()), enabled: seePlans });
  const planNames = (ids) => (!ids.length ? "Every plan" : seePlans && plans.data ? ids.map((id) => plans.data.find((p) => p.id === id)?.name ?? "unknown plan").join(", ") : `${ids.length} plan${ids.length === 1 ? "" : "s"}`);
  return (
    <>
      <PageHead title="Coupons" sub="Discount codes, free trials and intro offers." actions={manage && <Button onClick={() => setEdit(null)}><Plus className="size-4" aria-hidden />New coupon</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox label="Search coupons" value={f.get("search")} onChange={(v) => f.set("search", v)} />
        <Select variant="filter" aria-label="Status" value={f.get("status")} onChange={(v) => f.set("status", v)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
      </div>
      <QueryState query={q} isEmpty={!items.length} empty={filtered ? { title: "No coupons match", text: "Change the search or the filters." } : { title: "No coupons yet", text: "Add the first coupon." }}>
        <Table caption="Coupons" tableClassName="min-w-[56rem]">
          <THead><Th>Code</Th><Th>Offer</Th><Th>Plans</Th><Th>Valid</Th><Th>Uses</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></THead>
          <tbody>
            {pg.rows.map((c) => (
              <Tr key={c.id}>
                <Td><p className="font-semibold">{c.code}</p>{c.description && <p className="max-w-xs truncate text-xs text-dim">{c.description}</p>}</Td>
                <Td className="whitespace-nowrap">{offer(c)}{c.firstTimeOnly && <span className="block text-xs text-dim">first-time subscribers</span>}</Td>
                <Td className="text-muted">{planNames(c.planIds)}</Td>
                <Td className="text-xs text-muted">
                  {c.startsAt && <span className="block whitespace-nowrap">From {fmtDateTime(c.startsAt)}</span>}
                  {c.endsAt && <span className="block whitespace-nowrap">Until {fmtDateTime(c.endsAt)}</span>}
                  {!c.startsAt && !c.endsAt && "No end date"}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">{c.redemptions ?? "–"} / {c.maxRedemptions ?? "unlimited"}<span className="block text-xs text-dim">{c.maxPerUser} per user</span></Td>
                <Td><Badge tone={c.isActive ? "ok" : "neutral"}>{c.isActive ? "active" : "inactive"}</Badge></Td>
                <Td className="whitespace-nowrap text-right">{manage && <><Button variant="secondary" size="sm" className="mr-2" aria-label={`Edit ${c.code}`} onClick={() => setEdit(c)}>Edit</Button><Button variant={c.isActive ? "danger" : "secondary"} size="sm" aria-label={`${c.isActive ? "Deactivate" : "Activate"} ${c.code}`} onClick={() => setToggle(c)}>{c.isActive ? "Deactivate" : "Activate"}</Button></>}</Td>
              </Tr>
            ))}
          </tbody>
          <Pager {...pg.pager} />
        </Table>
      </QueryState>
      {edit !== undefined && <CouponDialog key={edit?.id ?? "new"} coupon={edit} plans={seePlans ? plans : null} onClose={() => setEdit(undefined)} />}
      <ConfirmDialog open={!!toggle} onClose={() => setToggle(null)} title={`${toggle?.isActive ? "Deactivate" : "Activate"} ${toggle?.code}?`} description={toggle?.isActive ? "Nobody can use this code until it is activated again." : "The code can be used again."} confirmLabel={toggle?.isActive ? "Deactivate" : "Activate"} danger={toggle?.isActive}
        onConfirm={async () => { try { await api.coupons.update(toggle.id, { isActive: !toggle.isActive }); } catch (e) { throw new Error(errMsg(e, MESSAGES), { cause: e }); } qc.invalidateQueries({ queryKey: ["coupons"] }); toast(toggle.isActive ? "Deactivated" : "Activated"); }} />
    </>
  );
}
