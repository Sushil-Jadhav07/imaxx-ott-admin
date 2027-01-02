/** Create or edit one row. The type and the page of a row cannot be changed later. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Select, Switch, useToast } from "@/ui";
import { api } from "@/lib/client";
import { isRanked, newRowBody, rowChanges, rowErrors, rowForm } from "@/lib/homeForm";
import { APP_PLATFORMS, AUTO_ROW_TYPES, CARD_STYLES, RANK_DAYS, RANK_TYPES, ROW_REF, ROW_SORTS, ROW_TYPES, TOP10_MODES } from "@/contracts";
import { ChipPicker } from "@/components/content/ChipPicker";
import { useFormErrors } from "@/components/useFormErrors";
import { HOME_MESSAGES } from "./messages";

const FIELDS = ["type", "title", "subtitle", "cardStyle", "maxItems", "config", "categoryId", "genreId", "languageId", "sort", "mode", "days", "platforms", "startsAt", "endsAt"];
const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));

/** lists: { categories, genres, languages } queries, used by the rows that show one of them. */
export function RowDialog({ screen, row, lists, onClose, onCreated }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [v, setV] = useState(() => rowForm(row));
  const form = useFormErrors({ fields: FIELDS, messages: HOME_MESSAGES, codeFields: { INVALID_SCHEDULE: "endsAt", ROW_TYPE_EXISTS: "type" } });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const ref = ROW_REF[v.type];
  const configError = form.errors.config ?? (ref && form.errors[ref[0]]);
  const list = ref && lists[ref[2]];
  const choices = (list?.data ?? []).filter((x) => ref[2] !== "languages" || x.isContent).map((x) => ({ value: x.id, label: x.name }));
  const ranked = isRanked(v.type, v.mode);
  const languageChoices = [{ value: "", label: "All languages" }, ...(lists.languages?.data ?? []).filter((x) => x.isContent).map((x) => ({ value: x.id, label: x.name }))];
  const save = useMutation({
    mutationFn: async () => {
      if (!row) return api.home.createRow(screen, newRowBody(v));
      const changes = rowChanges(row, v);
      return Object.keys(changes).length ? api.home.updateRow(row.id, changes) : row;
    },
    onSuccess: (saved) => { qc.invalidateQueries({ queryKey: ["home"] }); toast(row ? "Row saved" : "Row added"); onClose(); if (!row) onCreated(saved); },
    onError: form.fromServer,
  });
  const submit = (e) => { e.preventDefault(); form.clear(); if (form.check(rowErrors(v, !row))) save.mutate(); };
  return (
    <Dialog open onClose={onClose} title={row ? "Edit row" : "New row"} description={row ? "The row type cannot be changed." : "It is added at the bottom of the page."} className="w-[min(40rem,calc(100vw-2rem))]"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="row-form" loading={save.isPending}>Save</Button></>}>
      <form id="row-form" onSubmit={submit} noValidate className="grid gap-4">
        {form.notice && <Notice tone="bad">{form.notice}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Row type" error={form.errors.type}>{(p) => <Select {...p} disabled={!!row} value={v.type} onChange={(type) => setV((s) => ({ ...s, type, refId: "" }))} options={options(ROW_TYPES)} />}</Field>
          {ref && (
            <Field label={ref[1]} error={configError ?? (list?.isError ? `The ${ref[2]} could not be loaded.` : undefined)}>
              {(p) => <Select {...p} value={v.refId} onChange={set("refId")} placeholder={list?.isPending ? "Loading…" : `Choose a ${ref[1].toLowerCase()}`} options={choices} />}
            </Field>
          )}
          <Field label="Title (optional)" error={form.errors.title} hint="The heading shown above the row">{(p) => <Input {...p} autoFocus maxLength={120} value={v.title} onChange={(e) => set("title")(e.target.value)} />}</Field>
          <Field label="Subtitle (optional)" error={form.errors.subtitle}>{(p) => <Input {...p} maxLength={200} value={v.subtitle} onChange={(e) => set("subtitle")(e.target.value)} />}</Field>
          <Field label="Card style" error={form.errors.cardStyle}>{(p) => <Select {...p} value={v.cardStyle} onChange={set("cardStyle")} options={[...(row ? [] : [{ value: "", label: "Default for this type" }]), ...options(CARD_STYLES)]} />}</Field>
          <Field label="Most titles shown" error={form.errors.maxItems} hint={v.type === "top10" ? "1 to 10" : row ? "1 to 50" : "1 to 50. Empty = 20"}>{(p) => <Input {...p} inputMode="numeric" value={v.maxItems} onChange={(e) => set("maxItems")(e.target.value)} />}</Field>
          {AUTO_ROW_TYPES.includes(v.type) && <Field label="Order of titles" error={form.errors.sort}>{(p) => <Select {...p} value={v.sort} onChange={set("sort")} options={options(ROW_SORTS)} />}</Field>}
          {v.type === "top10" && <Field label="How the 10 are chosen" error={form.errors.mode} hint={v.mode === "auto" ? "Ranked like Trending; no titles to pick" : "You pick and order the titles"}>{(p) => <Select {...p} value={v.mode} onChange={set("mode")} options={options(TOP10_MODES)} />}</Field>}
        </div>
        {ranked && (
          <div className="grid gap-4 rounded-xl border border-line-soft bg-surface-2/40 p-4 sm:grid-cols-3">
            <p className="text-sm text-muted sm:col-span-3">Ranked by how many different viewers watched at least 2 minutes. {v.type === "trending" && "The row stays hidden in the apps until at least 5 titles qualify."}</p>
            <Field label="Viewing counted from" error={form.errors.days ?? configError}>{(p) => <Select {...p} value={v.days} onChange={set("days")} options={options(RANK_DAYS)} />}</Field>
            <Field label="Titles">{(p) => <Select {...p} value={v.rankType} onChange={set("rankType")} options={options(RANK_TYPES)} />}</Field>
            <Field label="Language">{(p) => <Select {...p} value={v.rankLanguageId} onChange={set("rankLanguageId")} options={languageChoices} />}</Field>
          </div>
        )}
        <ChipPicker label="Show in" options={options(APP_PLATFORMS)} value={v.platforms} onChange={set("platforms")} error={form.errors.platforms} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Show from (optional)" error={form.errors.startsAt} hint="India time">{(p) => <Input {...p} type="datetime-local" value={v.startsAt} onChange={(e) => set("startsAt")(e.target.value)} />}</Field>
          <Field label="Hide after (optional)" error={form.errors.endsAt} hint="India time">{(p) => <Input {...p} type="datetime-local" value={v.endsAt} onChange={(e) => set("endsAt")(e.target.value)} />}</Field>
        </div>
        <Switch label="Active" description="Inactive rows stay here but are hidden in the apps" checked={v.isActive} onChange={set("isActive")} />
      </form>
    </Dialog>
  );
}
