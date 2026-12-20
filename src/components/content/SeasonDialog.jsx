import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Textarea, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { changedFields } from "@/lib/rules";
import { ImageField } from "@/components/ImageField";
import { CONTENT_MESSAGES } from "./messages";
import { seasonLabel, whole } from "./series";

const body = (f) => ({
  ...(f.seasonNumber !== "" && { seasonNumber: Number(f.seasonNumber) }), name: f.name.trim() || null, synopsis: f.synopsis.trim() || null,
  releaseYear: f.releaseYear ? Number(f.releaseYear) : null, posterUrl: f.posterUrl || null,
});

export function SeasonDialog({ titleId, season, onClose, onSaved }) {
  const { toast } = useToast();
  const initial = { seasonNumber: season ? String(season.seasonNumber) : "", name: season?.name ?? "", synopsis: season?.synopsis ?? "", releaseYear: season?.releaseYear ? String(season.releaseYear) : "", posterUrl: season?.posterUrl ?? "" };
  const [v, setV] = useState(initial); const [err, setErr] = useState("");
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const save = useMutation({
    mutationFn: async () => {
      if (!season) return api.seasons.create(titleId, Object.fromEntries(Object.entries(body(v)).filter(([, x]) => x !== null)));
      const changes = changedFields(body(initial), body(v));
      return Object.keys(changes).length ? api.seasons.update(season.id, changes) : season;
    },
    onSuccess: (d) => { toast(season ? "Season saved" : "Season added"); onSaved(d); onClose(); },
    onError: (e) => setErr(errMsg(e, CONTENT_MESSAGES)),
  });
  const submit = (e) => { e.preventDefault(); setErr(""); if (!whole(v.seasonNumber) || !whole(v.releaseYear)) return setErr("Season number and year must be whole numbers."); save.mutate(); };
  return (
    <Dialog open onClose={onClose} title={season ? `Edit ${seasonLabel(season)}` : "Add season"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form="season-form" loading={save.isPending}>Save season</Button></>}>
      <form id="season-form" onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Season number" hint={season ? "0 = Specials" : "Empty = next number. 0 = Specials."}>{(p) => <Input {...p} inputMode="numeric" value={v.seasonNumber} onChange={(e) => set("seasonNumber")(e.target.value)} />}</Field>
          <Field label="Name (optional)" hint="For example “Part 2”">{(p) => <Input {...p} autoFocus value={v.name} onChange={(e) => set("name")(e.target.value)} />}</Field>
          <Field label="Release year (optional)">{(p) => <Input {...p} inputMode="numeric" value={v.releaseYear} onChange={(e) => set("releaseYear")(e.target.value)} />}</Field>
          <Field label="Synopsis (optional)" className="sm:col-span-2">{(p) => <Textarea {...p} value={v.synopsis} onChange={(e) => set("synopsis")(e.target.value)} />}</Field>
        </div>
        <ImageField label="Season poster" kind="poster" value={v.posterUrl} onChange={set("posterUrl")} />
      </form>
    </Dialog>
  );
}
