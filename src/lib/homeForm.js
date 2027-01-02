/** Home row <-> form <-> API body (/admin/home). Pure, so it can be tested in Node. */
import { APP_PLATFORMS, AUTO_ROW_TYPES, ROW_ITEM_LIMIT, ROW_REF } from "../contracts/index.js";
import { changedFields, toIstInput, toIstOffset } from "./rules.js";

/** Trending rows, and Top 10 rows in automatic mode, are ranked by viewing instead of picked by hand. */
export const isRanked = (type, mode) => type === "trending" || (type === "top10" && mode === "auto");
/** A row whose titles the admin picks (Top 10 only while it is not automatic). */
export const isHandPicked = (row) => Boolean(ROW_ITEM_LIMIT[row.type]) && !(row.type === "top10" && row.config?.mode === "auto");

export const rowForm = (row) => ({
  type: row?.type ?? "curated", title: row?.title ?? "", subtitle: row?.subtitle ?? "", cardStyle: row?.cardStyle ?? "",
  maxItems: row ? String(row.maxItems) : "", refId: row?.config?.[ROW_REF[row.type]?.[0]] ?? "", sort: row?.config?.sort ?? "newest",
  mode: row?.config?.mode ?? "manual", days: String(row?.config?.days ?? 7), rankType: row?.config?.type ?? "",
  rankLanguageId: row && isRanked(row.type, row.config?.mode) ? (row.config?.languageId ?? "") : "",
  platforms: row?.platforms ?? APP_PLATFORMS.map(([v]) => v), isActive: row?.isActive ?? true,
  startsAt: toIstInput(row?.startsAt), endsAt: toIstInput(row?.endsAt),
});

function rowBody(f) {
  const config = {};
  const ref = ROW_REF[f.type];
  if (ref && f.refId) config[ref[0]] = f.refId;
  if (AUTO_ROW_TYPES.includes(f.type)) config.sort = f.sort;
  if (f.type === "top10") config.mode = f.mode;
  if (isRanked(f.type, f.mode)) {
    config.days = Number(f.days);
    if (f.rankType) config.type = f.rankType;
    if (f.rankLanguageId) config.languageId = f.rankLanguageId;
  }
  return {
    title: f.title.trim() || null, subtitle: f.subtitle.trim() || null,
    ...(f.cardStyle && { cardStyle: f.cardStyle }),
    ...(String(f.maxItems).trim() !== "" && { maxItems: Number(f.maxItems) }),
    ...(Object.keys(config).length > 0 && { config }),
    platforms: f.platforms, isActive: f.isActive,
    startsAt: f.startsAt ? toIstOffset(f.startsAt) : null, endsAt: f.endsAt ? toIstOffset(f.endsAt) : null,
  };
}

/** Empty optional fields are left out, so the server's defaults apply. */
export const newRowBody = (f) => ({ type: f.type, ...Object.fromEntries(Object.entries(rowBody(f)).filter(([, v]) => v !== null)) });
/** Only what changed. Type and page cannot be edited. */
export const rowChanges = (row, f) => changedFields(rowBody(rowForm(row)), rowBody(f));

export function rowErrors(f, isNew) {
  const err = {};
  const max = f.type === "top10" ? 10 : 50;
  const n = String(f.maxItems).trim();
  if (n ? !(Number.isInteger(Number(n)) && Number(n) >= 1 && Number(n) <= max) : !isNew) err.maxItems = `A whole number from 1 to ${max}.`;
  if (ROW_REF[f.type] && !f.refId) err.config = `Choose a ${ROW_REF[f.type][1].toLowerCase()}.`;
  if (!f.platforms.length) err.platforms = "Choose at least one app.";
  if (f.startsAt && f.endsAt && f.endsAt <= f.startsAt) err.endsAt = "The end must be after the start.";
  return err;
}

/** The titles of a manual row, in order, as the content editor holds them. */
export const rowEntries = (row) => [...(row.items ?? [])].sort((a, b) => a.position - b.position).map((x) => ({
  titleId: x.title.id, title: x.title.title, type: x.title.type, status: x.title.status, image: x.title.posterUrl || x.title.thumbnailUrl,
  imageUrl: x.imageUrl ?? "", headline: x.headline ?? "", ctaLabel: x.ctaLabel ?? "",
  mobileImageUrl: x.mobileImageUrl ?? "", playTrailer: x.playTrailer ?? false,
}));

export const bannersBody = (entries) => entries.map((x) => ({
  titleId: x.titleId, imageUrl: x.imageUrl || null, headline: x.headline.trim() || null, ctaLabel: x.ctaLabel.trim() || null,
  mobileImageUrl: x.mobileImageUrl || null, playTrailer: Boolean(x.playTrailer),
}));
