/** Encoder settings for the broadcaster (OBS: Settings > Stream > Custom). The stream key is masked until Show is pressed and is never logged. */
import { Copy, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, useToast } from "@/ui";
import { maskKey } from "@/lib/liveForm";
import { Card } from "@/components/ui";

function Row({ label, value, secret }) {
  const { toast } = useToast(); const [shown, setShown] = useState(false);
  // A new value (after a key reset) starts hidden again.
  useEffect(() => setShown(false), [value]);
  if (!value) return null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast(`${label} copied`); } catch { toast("Could not copy. Select the text and copy it by hand.", "bad"); }
  };
  return (
    <div className="grid gap-1">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-md border border-line bg-surface-2 px-3 py-2 font-mono text-[13px]" data-secret={secret ? "true" : undefined}>{secret && !shown ? maskKey(value) : value}</code>
        {secret && <Button variant="secondary" size="sm" aria-pressed={shown} onClick={() => setShown((s) => !s)}>{shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}{shown ? "Hide" : "Show"}</Button>}
        <Button variant="secondary" size="sm" onClick={copy}><Copy className="size-4" aria-hidden />Copy</Button>
      </div>
    </div>
  );
}

export function Ingest({ ingest }) {
  if (!ingest) return <Card title="Broadcaster settings"><p className="text-sm text-muted">Encoder settings are no longer available for this event.</p></Card>;
  const srt = ingest.srtUrl || ingest.srtStreamId || ingest.srtPassphrase;
  return (
    <Card title="Broadcaster settings">
      <p className="mb-4 text-sm text-muted">Give these to the person who broadcasts. In OBS: Settings, Stream, Custom. The stream key is a secret: share it with the broadcaster only. It stops working when the event ends.</p>
      <div className="grid gap-4">
        <Row label="RTMPS server" value={ingest.rtmpsUrl} />
        <Row label="Stream key" value={ingest.streamKey} secret />
        {srt && <hr className="border-line" />}
        <Row label="SRT address" value={ingest.srtUrl} />
        <Row label="SRT stream ID" value={ingest.srtStreamId} secret />
        <Row label="SRT passphrase" value={ingest.srtPassphrase} secret />
      </div>
    </Card>
  );
}
