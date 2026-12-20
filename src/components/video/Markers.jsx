/** "Skip intro" and "Next episode" timings. Only changed markers are sent; an empty box clears one. */
import { useMutation } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useState } from "react";
import { Button, Input, Notice, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { changedFields, fmtClock, markerProblem, parseTime } from "@/lib/rules";
import { VIDEO_MESSAGES } from "./shared";

const FIELDS = [["introStartSeconds", "Intro starts"], ["introEndSeconds", "Intro ends"], ["creditsStartSeconds", "Credits start"]];
const toForm = (m) => Object.fromEntries(FIELDS.map(([k]) => [k, fmtClock(m?.[k])]));

export function Markers({ video, videoRef, playerOpen, disabled, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(() => toForm(video.markers)); const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: (changes) => api.videos.markers(video.id, changes),
    onSuccess: () => { toast("Markers saved"); onSaved(); },
    onError: (e) => setErr(errMsg(e, VIDEO_MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    const next = Object.fromEntries(FIELDS.map(([k]) => [k, parseTime(form[k])]));
    const problem = Object.values(next).some(Number.isNaN) ? "Write times like 95, 1:35 or 1:02:05." : markerProblem(next, video.durationSeconds);
    if (problem) return setErr(problem);
    const current = Object.fromEntries(FIELDS.map(([k]) => [k, video.markers?.[k] ?? null]));
    const changes = changedFields(current, next);
    if (!Object.keys(changes).length) return toast("Nothing changed");
    save.mutate(changes);
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-3" aria-label="Markers">
      {err && <Notice tone="bad">{err}</Notice>}
      {FIELDS.map(([k, label]) => (
        <div key={k} className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${video.id}-${k}`} className="w-24 text-[13px] text-muted">{label}</label>
          <Input id={`${video.id}-${k}`} className="h-9 w-24" placeholder="m:ss" disabled={disabled} value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
          {!disabled && <Button size="sm" variant="ghost" disabled={!playerOpen} aria-label={`${label}: use current player time`} onClick={() => setForm((f) => ({ ...f, [k]: fmtClock(Math.floor(videoRef.current?.currentTime ?? 0)) }))}><Clock className="size-4" aria-hidden />Use player time</Button>}
        </div>
      ))}
      {!disabled && !playerOpen && <p className="text-xs text-dim">Open the preview to copy times from the player.</p>}
      {!disabled && <Button type="submit" size="sm" variant="secondary" className="justify-self-start" loading={save.isPending}>Save markers</Button>}
    </form>
  );
}
