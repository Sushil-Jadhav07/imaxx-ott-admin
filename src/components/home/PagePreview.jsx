/** The page exactly as an app would get it (GET /admin/home/pages/{page}/preview). */
import { useQuery } from "@tanstack/react-query";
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

export function PagePreview({ screen }) {
  const [platform, setPlatform] = useState(""); const [ageRating, setAgeRating] = useState("A");
  const query = { platform, ageRating };
  const q = useQuery({ queryKey: ["home", "preview", screen, query], queryFn: () => api.home.preview(screen, query) });
  const rows = q.data?.rows ?? [];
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
