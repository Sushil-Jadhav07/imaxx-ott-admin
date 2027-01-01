/** The page exactly as an app would get it (GET /admin/home/pages/{page}/preview). */
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { Badge, Select } from "@/ui";
import { api, fmtDate } from "@/lib/client";
import { AGE_RATINGS, APP_PLATFORMS, ROW_TYPES } from "@/contracts";
import { Card } from "@/components/ui";
import { QueryState } from "@/components/list";

const typeLabel = Object.fromEntries(ROW_TYPES);
const WIDTH = { poster: "w-28", numbered: "w-28", landscape: "w-48" };

function Item({ item, style, hero }) {
  const wide = hero || style === "landscape";
  const image = hero ? item.imageUrl || item.bannerUrl : wide ? item.thumbnailUrl || item.bannerUrl || item.posterUrl : item.posterUrl || item.thumbnailUrl;
  return (
    <li className={`shrink-0 ${hero ? "w-72" : WIDTH[style] ?? "w-28"}`}>
      <div className={`grid place-items-center overflow-hidden rounded-lg bg-surface-3 text-center text-xs text-dim ${wide ? "aspect-video" : "aspect-[2/3]"}`}>
        {image ? <img src={image} alt="" loading="lazy" className="size-full object-cover" /> : "No image"}
      </div>
      <p className="mt-1 truncate text-sm font-medium">{item.rank ? `${item.rank}. ` : ""}{item.headline || item.title}</p>
      <p className="truncate text-xs text-dim">{[item.headline && item.title, item.ctaLabel && `Button: ${item.ctaLabel}`, item.ageRating, item.publishAt && `live ${fmtDate(item.publishAt)}`].filter(Boolean).join(" · ")}</p>
    </li>
  );
}

/** Phone-sized card for the compact preview: a hero banner with a Watch button, or a poster (Top 10 shows the rank). */
function PhoneCard({ item, style, hero }) {
  if (hero) {
    const image = item.imageUrl || item.bannerUrl;
    return (
      <li className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-surface-3">
        {image && <img src={image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />}
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2.5">
          <div className="min-w-0"><p className="truncate text-sm font-bold text-white">{item.headline || item.title}</p><p className="truncate text-[10px] text-white/70">{[item.ageRating, item.headline && item.title].filter(Boolean).join(" · ")}</p></div>
          <span className="shrink-0 rounded-md bg-amber px-2.5 py-1 text-[11px] font-bold text-on-amber">{item.ctaLabel || "Watch"}</span>
        </div>
      </li>
    );
  }
  const wide = style === "landscape";
  const image = wide ? item.thumbnailUrl || item.bannerUrl || item.posterUrl : item.posterUrl || item.thumbnailUrl;
  return (
    <li className={`relative shrink-0 overflow-hidden rounded-lg bg-surface-3 ${wide ? "aspect-video w-32" : "aspect-2/3 w-[5.25rem]"}`} title={item.title}>
      {image ? <img src={image} alt={item.title} loading="lazy" className="size-full object-cover" /> : <span className="grid size-full place-items-center p-1 text-center text-[10px] text-dim">{item.title}</span>}
      {item.rank && <span aria-hidden className="absolute bottom-0 left-1 font-display text-3xl leading-none text-white [-webkit-text-stroke:1px_rgb(0_0_0/0.6)]">{item.rank}</span>}
    </li>
  );
}

/** `compact`: a sticky phone-frame preview for the side of the Home builder. */
export function PagePreview({ screen, compact }) {
  const [platform, setPlatform] = useState(""); const [ageRating, setAgeRating] = useState("A");
  const query = { platform, ageRating };
  const q = useQuery({ queryKey: ["home", "preview", screen, query], queryFn: () => api.home.preview(screen, query) });
  const rows = q.data?.rows ?? [];
  if (compact) return (
    <section aria-label="Preview" className="rounded-2xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-semibold">Preview</h2><span className="text-[11px] font-medium text-amber-ink">Live layout</span></div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Select variant="compact" aria-label="Preview platform" value={platform} onChange={setPlatform} options={[{ value: "", label: "Any platform" }, ...APP_PLATFORMS.map(([value, label]) => ({ value, label }))]} />
        <Select variant="compact" aria-label="Viewer age limit" prefix="Age" value={ageRating} onChange={setAgeRating} options={AGE_RATINGS.map((r) => ({ value: r.value, label: r.value === "A" ? "All" : r.label.replace(/ \(.*\)$/, "") }))} />
      </div>
      <div className="scrollbar-none max-h-[calc(100dvh-16rem)] overflow-y-auto rounded-[1.6rem] border-4 border-surface-3 bg-bg p-3">
        <div className="mb-3 flex items-center justify-between"><span className="font-brand text-lg leading-none tracking-[0.07em] text-amber-ink">IMAXX TV</span><Search className="size-3.5 text-muted" aria-hidden /></div>
        <QueryState query={q} loadingRows={3} isEmpty={!rows.length} empty={{ title: "Nothing to show", text: "Empty rows, rows outside their schedule and unpublished titles are left out." }}>
          <div className="grid gap-4">
            {rows.map((row) => (
              <section key={row.id} aria-label={row.title || typeLabel[row.type] || row.type} className="min-w-0">
                {row.type !== "hero_banner" && <h3 className="mb-1.5 truncate text-xs font-bold text-amber-ink">{row.title || typeLabel[row.type] || row.type}</h3>}
                {row.personal ? <p className="rounded-lg border border-dashed border-line p-2 text-[11px] text-dim">Filled for each viewer in the app.</p>
                  : <ul className={`scrollbar-none flex gap-2 overflow-x-auto ${row.type === "hero_banner" ? "snap-x snap-mandatory" : ""}`}>{row.items.map((item) => <PhoneCard key={item.id} item={item} style={row.cardStyle} hero={row.type === "hero_banner"} />)}</ul>}
              </section>
            ))}
          </div>
        </QueryState>
      </div>
    </section>
  );
  return (
    <Card title="Preview" className="mb-4"
      actions={<div className="flex flex-wrap gap-2">
        <Select variant="compact" aria-label="Preview platform" value={platform} onChange={setPlatform} options={[{ value: "", label: "Any platform" }, ...APP_PLATFORMS.map(([value, label]) => ({ value, label }))]} />
        <Select variant="compact" aria-label="Viewer age limit" value={ageRating} onChange={setAgeRating} options={AGE_RATINGS} />
      </div>}>
      <QueryState query={q} isEmpty={!rows.length} empty={{ title: "Nothing to show", text: "Empty rows, rows outside their schedule and unpublished titles are left out." }}>
        <div className="grid gap-5">
          {rows.map((row) => (
            <section key={row.id} aria-label={row.title || typeLabel[row.type] || row.type} className="min-w-0">
              <div className="mb-2 flex flex-wrap items-baseline gap-2"><h3 className="font-semibold">{row.title || typeLabel[row.type] || row.type}</h3><Badge>{typeLabel[row.type] ?? row.type}</Badge>{row.subtitle && <span className="text-sm text-muted">{row.subtitle}</span>}</div>
              {row.personal ? <p className="text-sm text-muted">Filled for each viewer in the app.</p>
                : <ul className="flex gap-3 overflow-x-auto pb-2">{row.items.map((item) => <Item key={item.id} item={item} style={row.cardStyle} hero={row.type === "hero_banner"} />)}</ul>}
            </section>
          ))}
        </div>
      </QueryState>
    </Card>
  );
}
