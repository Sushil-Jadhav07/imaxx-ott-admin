/** Publish now / schedule dialog and the "still missing" checklist, shared by titles, seasons and episodes. */
import { CircleAlert, CircleCheck } from "lucide-react";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice } from "@/ui";
import { errMsg } from "@/lib/client";
import { missingLabel, toIstOffset } from "@/lib/rules";
import { CONTENT_MESSAGES } from "./messages";

/** What the server said is missing (details.missing), or which episodes have no video (details.episodes). */
export function publishFailure(e) {
  if (e.code !== "NOT_READY_TO_PUBLISH") return { text: errMsg(e, CONTENT_MESSAGES) };
  const d = e.details ?? {};
  if (d.episodes?.length) return { text: `These episodes have no ready video: ${d.episodes.map((x) => (typeof x === "object" ? (x.episodeNumber ?? x.title) : x)).join(", ")}.` };
  return { text: "It is not ready to publish yet.", missing: d.missing ?? [] };
}

export function Missing({ items }) {
  return (
    <ul aria-label="Problems to fix before publishing" className="mt-1 grid gap-1">
      {items.map((m) => <li key={m} className="flex items-start gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />{missingLabel(m)}</li>)}
    </ul>
  );
}
export const Ready = () => <p className="flex items-center gap-2 text-sm text-ok"><CircleCheck className="size-4" aria-hidden />Everything needed is filled in.</p>;

/**
 * schedule=false: publish now after a confirmation. schedule=true: ask for a date and time (India time, +05:30).
 * onConfirm(publishAt | undefined) must throw the ApiClientError when it fails.
 */
export function PublishDialog({ title, description, schedule, onConfirm, onClose }) {
  const [when, setWhen] = useState(""); const [busy, setBusy] = useState(false); const [failure, setFailure] = useState(null);
  const go = async () => {
    setFailure(null);
    if (schedule && !when) return setFailure({ text: "Choose a date and time." });
    if (schedule && new Date(toIstOffset(when)) <= new Date()) return setFailure({ text: "Choose a time in the future." });
    setBusy(true);
    try { await onConfirm(schedule ? toIstOffset(when) : undefined); onClose(); } catch (e) { setFailure(publishFailure(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title={title} description={description}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={go}>{schedule ? "Schedule" : "Publish now"}</Button></>}>
      <div className="grid gap-3">
        {schedule && <Field label="Goes live at (India time, +05:30)">{(p) => <Input {...p} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />}</Field>}
        {failure && <Notice tone="bad" title={failure.text}>{failure.missing?.length ? <Missing items={failure.missing} /> : null}</Notice>}
        {!schedule && !failure && <p className="text-sm text-muted">It appears in the apps right away.</p>}
      </div>
    </Dialog>
  );
}
