/** Import a video from a link (POST …/videos/import). The server fetches the file, so nothing goes through this browser. */
import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { Button, Dialog, Field, Input, Notice, Segmented, useToast } from "@/ui";
import { api } from "@/lib/client";
import { splitIssues } from "@/lib/rules";

/** Friendly text for the link errors the import call documents (all 400). Matched on error.code. */
export const LINK_MESSAGES = {
  INVALID_LINK: "That doesn't look like a valid link. Paste a full web address that starts with https://",
  LINK_NOT_REACHABLE: "The server couldn't open that link. Check that it is public and still works, then try again.",
  LINK_NOT_A_FILE: "That link opens a web page, not a video file. Paste a direct link to the video file.",
};

const PURPOSES = [{ value: "main", label: "Main video" }, { value: "trailer", label: "Trailer" }];

/** chooseMain: a movie, where the link can be the main video or the trailer. onImported also runs if this was closed meanwhile. */
export function ImportDialog({ ownerType, ownerId, purpose, chooseMain, onImported, onClose }) {
  const { toast } = useToast(); const form = useId(); const mounted = useRef(true);
  const [url, setUrl] = useState(""); const [choice, setChoice] = useState(purpose);
  const [urlError, setUrlError] = useState(""); const [problem, setProblem] = useState("");
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const run = useMutation({
    mutationKey: ["import-video", ownerId],
    mutationFn: (link) => (ownerType === "episode" ? api.videos.importForEpisode(ownerId, link) : api.videos.importForTitle(ownerId, choice, link)),
    onSuccess: async (data) => { await onImported(data, choice); if (mounted.current) onClose(); },
    onError: (e) => {
      const notSetUp = e.status === 503 && String(e.code).endsWith("_NOT_CONFIGURED");
      const message = notSetUp ? "Video import isn't set up on this server yet" : LINK_MESSAGES[e.code] ?? e.message;
      if (!mounted.current) return toast(message, "bad");
      if (e.code === "INVALID_LINK" || e.code === "LINK_NOT_REACHABLE" || e.code === "LINK_NOT_A_FILE") return setUrlError(message);
      if (e.code === "VALIDATION_ERROR") {
        const { fields, rest } = splitIssues(e.details, (path) => (path.endsWith("url") ? "url" : null));
        return setUrlError(fields.url ?? (rest.join(" · ") || e.message));
      }
      // Shown here too: a toast sits behind the dialog's backdrop.
      setProblem(message);
      if (!notSetUp) toast(message, "bad");
    },
  });

  const submit = (e) => {
    e.preventDefault();
    if (run.isPending) return;
    const link = url.trim();
    setUrlError(""); setProblem("");
    if (!/^https:\/\/\S/i.test(link)) return setUrlError(link ? "The link must start with https://" : "Paste the link to the video file.");
    run.mutate(link);
  };

  return (
    <Dialog open onClose={onClose} title="Import from link" description="The server downloads the file from the link. A video that is already live stays live until the new one is ready."
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" form={form} loading={run.isPending}>Import</Button></>}>
      <form id={form} onSubmit={submit} noValidate className="grid gap-4">
        {problem && <Notice tone="bad">{problem}</Notice>}
        {chooseMain && (
          <div className="grid justify-items-start gap-1.5">
            <p className="text-[13px] font-medium text-muted">Use as</p>
            <Segmented label="Use as" value={choice} onChange={setChoice} options={PURPOSES} />
          </div>
        )}
        <Field label="Link to the video file" error={urlError || undefined} hint="Dropbox, Google Drive or any direct download link">
          {(p) => <Input {...p} type="url" autoFocus placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />}
        </Field>
      </form>
    </Dialog>
  );
}
