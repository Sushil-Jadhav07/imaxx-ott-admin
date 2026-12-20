/** Subtitle files of one video (.vtt or .srt, 2 MB). The same language code replaces the earlier file. */
import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ConfirmDialog, Input, Notice, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { subtitleFileProblem } from "@/lib/rules";
import { VIDEO_MESSAGES } from "./shared";

export function Subtitles({ video, disabled, onSaved }) {
  const { toast } = useToast(); const input = useRef(null);
  const [file, setFile] = useState(null); const [code, setCode] = useState(""); const [label, setLabel] = useState(""); const [err, setErr] = useState(""); const [del, setDel] = useState(null);
  const add = useMutation({
    mutationFn: () => api.videos.addSubtitles(video.id, file, code.trim().toLowerCase(), label.trim()),
    onSuccess: () => { toast("Subtitles added"); setFile(null); setCode(""); setLabel(""); if (input.current) input.current.value = ""; onSaved(); },
    onError: (e) => setErr(errMsg(e, VIDEO_MESSAGES)),
  });
  const submit = (e) => {
    e.preventDefault(); setErr("");
    if (!file) return setErr("Choose a .vtt or .srt file.");
    const problem = subtitleFileProblem(file);
    if (problem) return setErr(problem);
    if (!/^[a-z]{2,3}$/i.test(code.trim())) return setErr("Enter the language code, such as en, hi or ta.");
    if (!label.trim()) return setErr("Enter the name shown in the player, such as English.");
    add.mutate();
  };
  const items = video.subtitles ?? [];
  return (
    <div className="grid gap-3">
      {items.length === 0 && <p className="text-sm text-muted">No subtitles yet.</p>}
      <ul className="grid gap-1">
        {items.map((s) => (
          <li key={s.languageCode} className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-1.5 text-sm">
            <span>{s.label} <span className="text-dim">({s.languageCode})</span></span>
            {!disabled && <Button size="sm" variant="ghost" className="px-1.5" aria-label={`Remove ${s.label} subtitles`} onClick={() => setDel(s)}><Trash2 className="size-4" aria-hidden /></Button>}
          </li>
        ))}
      </ul>
      {!disabled && (
        <form onSubmit={submit} noValidate className="grid gap-2" aria-label="Add subtitles">
          {err && <Notice tone="bad">{err}</Notice>}
          <input ref={input} type="file" accept=".vtt,.srt" aria-label="Subtitle file" className="w-full text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm file:text-text" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <div className="flex gap-2">
            <Input className="h-9 w-20" aria-label="Language code" placeholder="en" value={code} onChange={(e) => setCode(e.target.value)} />
            <Input className="h-9" aria-label="Name in the player" placeholder="English" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <Button type="submit" size="sm" variant="secondary" className="justify-self-start" loading={add.isPending}>Add subtitles</Button>
        </form>
      )}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} danger confirmLabel="Remove" title={del ? `Remove ${del.label} subtitles?` : ""} description="Viewers will no longer see them."
        onConfirm={async () => { await api.videos.removeSubtitles(video.id, del.languageCode).catch((e) => { throw new Error(errMsg(e, VIDEO_MESSAGES), { cause: e }); }); toast("Subtitles removed"); onSaved(); }} />
    </div>
  );
}
