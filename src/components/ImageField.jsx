/** Image picker: upload (POST /admin/uploads/image), choose an earlier upload, or paste a URL. Saves the returned `url`. */
import { useQuery } from "@tanstack/react-query";
import { ImageOff, ImagePlus, Images, Link2, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button, Dialog, Input, Notice, Spinner } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { imageFileProblem } from "@/lib/rules";
import { asList, Pager, QueryState } from "@/components/list";

const SHAPE = { poster: "aspect-[2/3] w-24", banner: "aspect-video w-44", thumbnail: "aspect-video w-40", logo: "aspect-video w-40", photo: "aspect-square w-24" };
const MESSAGES = {
  INVALID_IMAGE: "That file is not a readable image.",
  UNSUPPORTED_IMAGE_FORMAT: "Use a JPG, PNG, WebP or AVIF image.",
  IMAGE_TOO_SMALL: "The image is too small: both sides need at least 100 px.",
  FILE_TOO_LARGE: "The image is over 10 MB.",
};

const readSize = (file) => new Promise((resolve) => {
  const url = URL.createObjectURL(file); const img = new Image();
  const done = (v) => { URL.revokeObjectURL(url); resolve(v); };
  img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
  img.onerror = () => done(null); // the browser cannot decode it: let the server decide
  img.src = url;
});

function Library({ kind, open, onClose, onPick }) {
  const [page, setPage] = useState(1);
  const query = { kind, page, limit: 18 };
  const q = useQuery({ queryKey: ["images", query], queryFn: () => api.images.list(query), enabled: open });
  const items = q.data?.items ?? [];
  return (
    <Dialog open={open} onClose={onClose} title={`Choose an earlier ${kind}`} className="w-[min(44rem,calc(100vw-2rem))]">
      <QueryState query={q} isEmpty={!items.length} empty={{ title: "No uploads yet", text: "Upload an image first." }}>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => { onPick(i.url); onClose(); }} className="block w-full rounded-lg border border-line p-1 text-left hover:border-amber" title={i.originalName}>
                <img src={i.url} alt={i.originalName ?? "Uploaded image"} loading="lazy" className="aspect-square w-full rounded object-contain" />
                <span className="block truncate text-xs text-dim">{i.originalName}</span>
              </button>
            </li>
          ))}
        </ul>
        <Pager page={page} limit={18} total={q.data?.total} onPage={setPage} />
      </QueryState>
    </Dialog>
  );
}

export function ImageField({ label, kind, value, onChange, disabled, hint }) {
  const id = useId(); const input = useRef(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [noStorage, setNoStorage] = useState(false);
  const [byUrl, setByUrl] = useState(false); const [url, setUrl] = useState(""); const [library, setLibrary] = useState(false); const [broken, setBroken] = useState("");
  // Recommended shape and size per kind, asked once for every image field. Only a hint: nothing is shown if it fails.
  const kinds = useQuery({ queryKey: ["image-kinds"], queryFn: async () => asList(await api.images.kinds()), enabled: !disabled, staleTime: Infinity });
  const spec = kinds.data?.find((k) => k.kind === kind);

  const upload = async (file) => {
    setErr("");
    const problem = imageFileProblem(file) || imageFileProblem(file, await readSize(file));
    if (problem) return setErr(problem);
    setBusy(true);
    try { const d = await api.images.upload(kind, file); setNoStorage(false); onChange(d.url); } catch (e) {
      if (e.code === "MEDIA_NOT_CONFIGURED") { setNoStorage(true); setByUrl(true); }
      else setErr(errMsg(e, MESSAGES));
    } finally { setBusy(false); }
  };
  const applyUrl = () => {
    if (!/^https?:\/\/\S+$/i.test(url.trim())) return setErr("Paste a full image address starting with https://");
    setErr(""); onChange(url.trim()); setUrl("");
  };

  return (
    <div className="grid content-start gap-2" role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="text-[13px] font-medium text-muted">{label}</p>
      <div className="flex flex-wrap items-start gap-3">
        <div className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-line bg-surface-2 text-dim ${SHAPE[kind]}`}>
          {busy ? <Spinner /> : value && broken !== value ? <img src={value} alt={label} className="size-full object-contain" onError={() => setBroken(value)} /> : value ? <ImageOff className="size-5" aria-label="The image could not be loaded" /> : <ImagePlus className="size-5" aria-hidden />}
        </div>
        {!disabled && (
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
            <Button size="sm" variant="secondary" loading={busy} onClick={() => input.current?.click()}><ImagePlus className="size-4" aria-hidden />{value ? "Replace" : "Upload"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setLibrary(true)}><Images className="size-4" aria-hidden />Choose existing</Button>
            <Button size="sm" variant="ghost" aria-expanded={byUrl} onClick={() => setByUrl((v) => !v)}><Link2 className="size-4" aria-hidden />Paste URL</Button>
            {value && <Button size="sm" variant="ghost" onClick={() => onChange("")}><Trash2 className="size-4" aria-hidden />Remove</Button>}
          </div>
        )}
      </div>
      {noStorage && <Notice tone="warn">Image storage isn&apos;t set up on the server yet. Paste an image URL instead.</Notice>}
      {byUrl && !disabled && (
        <div className="flex gap-2">
          <Input aria-label={`${label} URL`} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyUrl(); } }} />
          <Button variant="secondary" onClick={applyUrl}>Use</Button>
        </div>
      )}
      {err && <p role="alert" className="text-xs text-bad">{err}</p>}
      {!disabled && spec && <p className="text-xs text-dim">Recommended shape {spec.recommendedAspect}{spec.widths?.length ? `, ${Math.max(...spec.widths)} px wide or more` : ""}.</p>}
      {hint && <p className="text-xs text-dim">{hint}</p>}
      {library && <Library kind={kind} open onClose={() => setLibrary(false)} onPick={onChange} />}
    </div>
  );
}
