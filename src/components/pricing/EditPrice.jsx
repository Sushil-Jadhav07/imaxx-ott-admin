/** Changes one title's ways to watch and prices (PATCH /admin/pricing/titles/{id}). */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, useToast } from "@/ui";
import { api } from "@/lib/client";
import { priceBody, priceChanged, priceErrors, priceForm, PRICING_MESSAGES, RENT_HOURS_MAX } from "@/lib/pricingForm";
import { useFormErrors } from "@/components/useFormErrors";
import { AccessChips } from "./Fields";

const FIELDS = ["accessTypes", "rentPrice", "rentWindowHours", "buyPrice"];

export function EditPrice({ row, onClose }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => priceForm(row));
  const form = useFormErrors({ fields: FIELDS, messages: PRICING_MESSAGES, codeFields: { INVALID_PRICING: "accessTypes" } });
  const save = useMutation({
    mutationFn: () => api.pricing.update(row.titleId, priceBody(v)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["pricing"] }); toast("Prices saved"); onClose(); },
    onError: (e) => { form.fromServer(e); if (e.code === "TITLE_NOT_FOUND" || e.code === "NOT_FOUND") qc.invalidateQueries({ queryKey: ["pricing"] }); },
  });
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const rent = v.accessTypes.includes("rent"), buy = v.accessTypes.includes("buy");
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(priceErrors(v))) save.mutate(); };
  return (
    <Dialog open onClose={onClose} title={`Prices for ${row.title}`} description="Changes apply to new purchases. Existing rentals and purchases keep what was paid."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="price-form" loading={save.isPending} disabled={!priceChanged(row, v)}>Save prices</Button></>}>
      <form id="price-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <Field label="Ways to watch" error={form.errors.accessTypes} hint="Free cannot be combined with another way to watch.">{(p) => <AccessChips {...p} value={v.accessTypes} onChange={(accessTypes) => setV((s) => ({ ...s, accessTypes }))} />}</Field>
        {rent && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rent price (₹, with GST)" error={form.errors.rentPrice}>{(p) => <Input {...p} inputMode="decimal" value={v.rentPrice} onChange={set("rentPrice")} />}</Field>
            <Field label="Rental window (hours)" error={form.errors.rentWindowHours} hint={`1 to ${RENT_HOURS_MAX} hours`}>{(p) => <Input {...p} inputMode="numeric" value={v.rentWindowHours} onChange={set("rentWindowHours")} />}</Field>
          </div>
        )}
        {buy && <Field label="Buy price (₹, with GST)" error={form.errors.buyPrice} hint={rent ? "Must be higher than the rent price." : undefined}>{(p) => <Input {...p} inputMode="decimal" value={v.buyPrice} onChange={set("buyPrice")} />}</Field>}
      </form>
    </Dialog>
  );
}
