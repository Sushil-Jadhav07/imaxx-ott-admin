/** Add a creator or studio, or edit one. Editing sends only the fields that changed. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Select, Textarea, useToast } from "@/ui";
import { api } from "@/lib/client";
import { CREATOR_STATUSES, CREATOR_TYPES } from "@/contracts";
import { blankCreator, creatorChanges, creatorCreateBody, creatorErrors, creatorForm } from "@/lib/communityForm";
import { useFormErrors } from "@/components/useFormErrors";
import { CREATOR_MESSAGES } from "@/components/community/messages";

const FIELDS = ["name", "type", "contactName", "email", "phone", "website", "logoUrl", "bio", "revenueSharePercent", "notes", "status"];

export function CreatorDialog({ creator, onClose, onSaved }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => (creator ? creatorForm(creator) : blankCreator()));
  const form = useFormErrors({ fields: FIELDS, messages: CREATOR_MESSAGES });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      if (!creator) return api.creators.create(creatorCreateBody(v));
      const changes = creatorChanges(creator, v);
      return Object.keys(changes).length ? api.creators.update(creator.id, changes) : creator;
    },
    onSuccess: (saved) => { qc.invalidateQueries({ queryKey: ["creators"] }); toast(creator ? "Creator saved" : "Creator added"); onSaved?.(saved); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(creatorErrors(v))) save.mutate(); };
  const text = (k, label, props = {}, hint) => <Field label={label} hint={hint} error={form.errors[k]}>{(p) => <Input {...p} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;
  return (
    <Dialog open onClose={onClose} title={creator ? "Edit creator" : "New creator or studio"} className="w-[min(42rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="creator-form" loading={save.isPending}>{creator ? "Save" : "Add creator"}</Button></>}>
      <form id="creator-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {form.notice && <div className="sm:col-span-2"><Notice tone="bad">{form.notice}</Notice></div>}
        <div className="sm:col-span-2">{text("name", "Name", { autoFocus: true })}</div>
        <Field label="Type" error={form.errors.type}>{(p) => <Select {...p} value={v.type} onChange={set("type")} options={CREATOR_TYPES.map(([value, label]) => ({ value, label }))} />}</Field>
        {!creator && <Field label="Starts as" hint="Pending creators wait for approval" error={form.errors.status}>{(p) => <Select {...p} value={v.status} onChange={set("status")} options={CREATOR_STATUSES.filter(([k]) => k !== "suspended").map(([value, label]) => ({ value, label }))} />}</Field>}
        {text("contactName", "Contact person")}
        {text("email", "Email", { type: "email" })}
        {text("phone", "Phone", { inputMode: "tel" })}
        {text("website", "Website", { inputMode: "url" }, "Starts with https://")}
        {text("logoUrl", "Logo address", { inputMode: "url" }, "Starts with https://")}
        {text("revenueSharePercent", "Revenue share (%)", { inputMode: "decimal" }, "Their agreed share of rent and buy revenue, used for estimates")}
        <div className="sm:col-span-2"><Field label="About" error={form.errors.bio}>{(p) => <Textarea {...p} rows={3} value={v.bio} onChange={(e) => set("bio")(e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Internal notes" hint="Only staff see this" error={form.errors.notes}>{(p) => <Textarea {...p} rows={2} value={v.notes} onChange={(e) => set("notes")(e.target.value)} />}</Field></div>
      </form>
    </Dialog>
  );
}
