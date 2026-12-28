/** Schedule a live event, or edit one. Editing sends only the fields that changed. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Select, Switch, Textarea, useToast } from "@/ui";
import { api, useStaff } from "@/lib/client";
import { AGE_RATINGS } from "@/contracts";
import { blankLive, LIVE_ACCESS, LIVE_DESCRIPTION_MAX, LIVE_TITLE_MAX, liveActions, liveChanges, liveCreateBody, liveErrors, liveForm } from "@/lib/liveForm";
import { useFormErrors } from "@/components/useFormErrors";
import { ImageField } from "@/components/ImageField";
import { LIVE_MESSAGES } from "@/components/live/messages";

const FIELDS = ["title", "description", "posterUrl", "bannerUrl", "creatorId", "ageRating", "access", "isPublished", "replayEnabled", "scheduledAt"];

export function LiveDialog({ event, onClose, onSaved }) {
  const qc = useQueryClient(); const { toast } = useToast(); const { can } = useStaff();
  const [v, setV] = useState(() => (event ? liveForm(event) : blankLive()));
  const form = useFormErrors({ fields: FIELDS, messages: LIVE_MESSAGES, codeFields: { CREATOR_NOT_FOUND: "creatorId", SCHEDULE_IN_PAST: "scheduledAt" } });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  // The creator list needs creators.view; without it the creator stays as it is and the picker is not shown.
  const seeCreators = can(["creators.view", "creators.manage"]);
  const creators = useQuery({ queryKey: ["creators", "picker"], queryFn: () => api.creators.list({ status: "active", limit: 100 }), enabled: seeCreators, staleTime: 60_000 });
  const creatorOptions = [{ value: "", label: "No creator" }, ...(creators.data?.items ?? []).map((c) => ({ value: c.id, label: c.name }))];
  if (event?.creator && !creatorOptions.some((o) => o.value === event.creator.id)) creatorOptions.push({ value: event.creator.id, label: event.creator.name });
  const lockedSchedule = !!event && !liveActions(event).editSchedule;

  const save = useMutation({
    mutationFn: () => {
      if (!event) return api.live.create(liveCreateBody(v));
      const changes = liveChanges(event, v);
      return Object.keys(changes).length ? api.live.update(event.id, changes) : event;
    },
    onSuccess: (saved) => { qc.invalidateQueries({ queryKey: ["live"] }); toast(event ? "Event saved" : "Event scheduled"); onSaved?.(saved); onClose(); },
    onError: form.fromServer,
  });
  const submit = (e) => { e.preventDefault(); if (save.isPending) return; form.clear(); if (form.check(liveErrors(v, { requireSchedule: !lockedSchedule }))) save.mutate(); };
  const text = (k, label, props = {}, hint) => <Field label={label} hint={hint} error={form.errors[k]}>{(p) => <Input {...p} {...props} value={v[k]} onChange={(e) => set(k)(e.target.value)} />}</Field>;

  return (
    <Dialog open onClose={onClose} title={event ? "Edit live event" : "Schedule a live event"} className="w-[min(44rem,calc(100vw-2rem))]"
      description={event ? undefined : "The video service creates the stream for this event. The stream key shows on the event page afterwards."}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="live-form" loading={save.isPending}>{event ? "Save" : "Schedule event"}</Button></>}>
      <form id="live-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {form.notice && <div className="sm:col-span-2"><Notice tone="bad">{form.notice}</Notice></div>}
        <div className="sm:col-span-2">{text("title", "Title", { autoFocus: true, maxLength: LIVE_TITLE_MAX + 40 })}</div>
        <div className="sm:col-span-2">
          <Field label="Description" hint={`${v.description.length}/${LIVE_DESCRIPTION_MAX}`} error={form.errors.description}>{(p) => <Textarea {...p} rows={3} value={v.description} onChange={(e) => set("description")(e.target.value)} />}</Field>
        </div>
        <Field label="Starts at (India time)" hint={lockedSchedule ? "The start time cannot change once the event has started." : undefined} error={form.errors.scheduledAt}>
          {(p) => <Input {...p} type="datetime-local" disabled={lockedSchedule} value={v.scheduledAt} onChange={(e) => set("scheduledAt")(e.target.value)} />}
        </Field>
        {seeCreators
          ? <Field label="Creator" hint="Optional" error={form.errors.creatorId}>{(p) => <Select {...p} value={v.creatorId} onChange={set("creatorId")} options={creatorOptions} />}</Field>
          : <div aria-hidden className="hidden sm:block" />}
        <Field label="Age rating" error={form.errors.ageRating}>{(p) => <Select {...p} value={v.ageRating} onChange={set("ageRating")} options={AGE_RATINGS} />}</Field>
        <Field label="Who can watch" error={form.errors.access}>{(p) => <Select {...p} value={v.access} onChange={set("access")} options={LIVE_ACCESS.map(([value, label]) => ({ value, label }))} />}</Field>
        <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
          <div><ImageField label="Poster" kind="poster" value={v.posterUrl} onChange={set("posterUrl")} />{form.errors.posterUrl && <p role="alert" className="mt-1 text-xs text-bad">{form.errors.posterUrl}</p>}</div>
          <div><ImageField label="Banner" kind="banner" value={v.bannerUrl} onChange={set("bannerUrl")} />{form.errors.bannerUrl && <p role="alert" className="mt-1 text-xs text-bad">{form.errors.bannerUrl}</p>}</div>
        </div>
        <Switch label="Visible in the apps" description="Turn off for a staff-only rehearsal." checked={v.isPublished} onChange={set("isPublished")} />
        <Switch label="Keep a replay" description="The recording appears after the event ends." checked={v.replayEnabled} onChange={set("replayEnabled")} />
      </form>
    </Dialog>
  );
}
