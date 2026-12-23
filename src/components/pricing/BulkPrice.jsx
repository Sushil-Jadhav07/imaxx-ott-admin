/**
 * Changes the prices of several titles at once (PUT /admin/pricing/titles). Each title is saved on its own, so some can
 * fail while others save. Saved rows are locked and never sent again; failed rows stay open for a correction and a retry.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Fragment, useState } from "react";
import { Badge, Button, Dialog, Input, Notice, Table, Td, Th, THead, Tr } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { bulkOutcome, bulkPlan, priceForm, PRICING_MESSAGES } from "@/lib/pricingForm";
import { AccessChips } from "./Fields";

const cell = "h-9 w-24";

function RowInputs({ title, f, set, errors, disabled }) {
  const rent = f.accessTypes.includes("rent"), buy = f.accessTypes.includes("buy");
  const input = (k, label, on, extra) => (on ? <Input aria-label={`${label} for ${title}`} aria-invalid={errors[k] ? true : undefined} title={errors[k]} disabled={disabled} inputMode="decimal" className={cell} value={f[k]} onChange={(e) => set({ [k]: e.target.value })} {...extra} /> : <span className="text-dim">—</span>);
  return (
    <>
      <Td><AccessChips small label={`Ways to watch for ${title}`} value={f.accessTypes} disabled={disabled} onChange={(accessTypes) => set({ accessTypes })} /></Td>
      <Td>{input("rentPrice", "Rent price", rent)}</Td>
      <Td>{input("rentWindowHours", "Rental window in hours", rent, { inputMode: "numeric", className: "h-9 w-20" })}</Td>
      <Td>{input("buyPrice", "Buy price", buy)}</Td>
    </>
  );
}

export function BulkPrice({ rows: opened, onClose, onSaved }) {
  const qc = useQueryClient();
  /** The rows are fixed when the dialog opens, so saved titles stay visible here even after they leave the selection. */
  const [rows] = useState(opened);
  const [forms, setForms] = useState(() => Object.fromEntries(rows.map((r) => [r.titleId, priceForm(r)])));
  const [all, setAll] = useState(() => priceForm({ accessTypes: [] }));
  const [saved, setSaved] = useState({}); const [failed, setFailed] = useState({}); const [clientErrors, setClientErrors] = useState({});
  const [notice, setNotice] = useState(""); const [ran, setRan] = useState(false);
  const entries = rows.map((r) => ({ id: r.titleId, base: r, form: forms[r.titleId], saved: r.titleId in saved }));
  const plan = bulkPlan(entries);
  const edit = (id, patch) => { setForms((s) => ({ ...s, [id]: { ...s[id], ...patch } })); setFailed((s) => { const n = { ...s }; delete n[id]; return n; }); setClientErrors((s) => { const n = { ...s }; delete n[id]; return n; }); };
  const applyAll = () => setForms((s) => Object.fromEntries(Object.entries(s).map(([id, f]) => [id, id in saved ? f : { ...all, accessTypes: [...all.accessTypes] }])));

  const run = useMutation({
    mutationFn: (items) => api.pricing.bulk(items),
    onSuccess: (data, items) => {
      const out = bulkOutcome(items.map((i) => i.titleId), data);
      setSaved((s) => ({ ...s, ...out.saved })); setFailed(out.failed); setRan(true);
      const ok = Object.keys({ ...saved, ...out.saved }).length, bad = Object.keys(out.failed).length;
      setNotice(bad ? `${ok} saved, ${bad} failed. Correct the failed rows and try again; the saved ones will not be sent again.` : `All ${ok} saved.`);
      if (ok) { qc.invalidateQueries({ queryKey: ["pricing"] }); onSaved(Object.keys(out.saved)); }
    },
    onError: (e) => setNotice(errMsg(e, PRICING_MESSAGES)),
  });
  const submit = () => {
    setNotice("");
    if (Object.keys(plan.errors).length) { setClientErrors(plan.errors); setNotice("Check the marked rows."); return; }
    if (!plan.items.length) { setNotice("Nothing has changed yet."); return; }
    setClientErrors({}); run.mutate(plan.items);
  };
  const failedCount = Object.keys(failed).length;
  const label = ran ? (plan.items.length ? `Retry ${plan.items.length} failed` : "Nothing left to save") : `Save ${plan.items.length} ${plan.items.length === 1 ? "title" : "titles"}`;
  const rentOn = all.accessTypes.includes("rent"), buyOn = all.accessTypes.includes("buy");
  return (
    <Dialog open onClose={onClose} title={`Edit prices for ${rows.length} ${rows.length === 1 ? "title" : "titles"}`} className="w-[min(64rem,calc(100vw-2rem))]"
      description="Each title is saved on its own. Prices are in rupees, with GST. Changes apply to new purchases only."
      footer={<><Button variant="ghost" onClick={onClose}>{ran ? "Close" : "Cancel"}</Button><Button loading={run.isPending} disabled={!plan.items.length && !Object.keys(plan.errors).length} onClick={submit}>{label}</Button></>}>
      <div className="grid gap-4">
        {notice && <Notice tone={failedCount || !ran ? "bad" : "ok"} role="status">{notice}</Notice>}
        <fieldset className="grid gap-3 rounded-lg border border-line-soft p-3">
          <legend className="px-1 text-[13px] font-medium text-muted">Set the same values on every unsaved row</legend>
          <div className="flex flex-wrap items-end gap-3">
            <AccessChips small label="Ways to watch for all rows" value={all.accessTypes} onChange={(accessTypes) => setAll((s) => ({ ...s, accessTypes }))} />
            {rentOn && <Input aria-label="Rent price for all rows" placeholder="Rent ₹" inputMode="decimal" className={cell} value={all.rentPrice} onChange={(e) => setAll((s) => ({ ...s, rentPrice: e.target.value }))} />}
            {rentOn && <Input aria-label="Rental window for all rows" placeholder="Hours" inputMode="numeric" className="h-9 w-20" value={all.rentWindowHours} onChange={(e) => setAll((s) => ({ ...s, rentWindowHours: e.target.value }))} />}
            {buyOn && <Input aria-label="Buy price for all rows" placeholder="Buy ₹" inputMode="decimal" className={cell} value={all.buyPrice} onChange={(e) => setAll((s) => ({ ...s, buyPrice: e.target.value }))} />}
            <Button size="sm" variant="secondary" disabled={!all.accessTypes.length} onClick={applyAll}>Apply to all rows</Button>
          </div>
        </fieldset>
        <Table caption="Prices to save" tableClassName="min-w-[54rem]">
          <THead><Th>Title</Th><Th>Ways to watch</Th><Th>Rent ₹</Th><Th>Window (h)</Th><Th>Buy ₹</Th><Th>Result</Th></THead>
          <tbody>
            {rows.map((r) => {
              const id = r.titleId, done = id in saved, bad = failed[id], errs = clientErrors[id] ?? {};
              return (
                <Fragment key={id}>
                  <Tr className={bad || Object.keys(errs).length ? "bg-bad/5" : done ? "bg-ok/5" : undefined}>
                    <Td className="max-w-56 font-medium"><span className="block truncate">{r.title}</span><span className="block text-xs font-normal text-dim">{r.type}</span></Td>
                    <RowInputs title={r.title} f={forms[id]} errors={errs} disabled={done} set={(patch) => edit(id, patch)} />
                    <Td className="whitespace-nowrap">
                      {done ? <Badge tone="ok"><Check className="size-3" aria-hidden />Saved</Badge> : bad ? <Badge tone="bad">Failed</Badge> : Object.keys(errs).length ? <Badge tone="bad">Fix</Badge> : plan.unchanged.includes(id) ? <span className="text-xs text-dim">No change</span> : <span className="text-xs text-dim">Not saved yet</span>}
                    </Td>
                  </Tr>
                  {(bad || Object.keys(errs).length > 0) && (
                    <tr className="bg-bad/5"><td colSpan={6} className="px-3 pb-2.5 text-xs text-bad"><p role="alert">{r.title}: {bad ? (PRICING_MESSAGES[bad.code] ?? bad.message) : Object.values(errs).join(" ")}</p></td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </Table>
        {plan.unchanged.length > 0 && <p className="text-xs text-dim">{plan.unchanged.length} {plan.unchanged.length === 1 ? "row has" : "rows have"} no change and will be skipped.</p>}
      </div>
    </Dialog>
  );
}
