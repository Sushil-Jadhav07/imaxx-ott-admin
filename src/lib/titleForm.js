/** Title <-> form <-> API body, following "Create / edit body" in CONTENT_API.md. Pure, so it can be tested in Node. */
import { changedFields, pricingErrors } from "./rules.js";

const s = (v) => (v === null || v === undefined ? "" : String(v));

export function toForm(t) {
  return {
    title: s(t.title), slug: s(t.slug), shortSynopsis: s(t.shortSynopsis), synopsis: s(t.synopsis),
    releaseYear: s(t.releaseYear), releaseDate: s(t.releaseDate).slice(0, 10),
    durationMinutes: t.durationSeconds ? String(Math.round(t.durationSeconds / 60)) : "",
    originalLanguageId: s(t.originalLanguageId), ageRating: t.ageRating || "UA13", contentWarnings: t.contentWarnings ?? [],
    accessTypes: t.accessTypes ?? ["subscription"], rentPrice: s(t.rentPrice), rentWindowHours: s(t.rentWindowHours), buyPrice: s(t.buyPrice),
    downloadsAllowed: !!t.downloadsAllowed, downloadExpiryDays: s(t.downloadExpiryDays ?? 7),
    isComingSoon: !!t.isComingSoon, isFeatured: !!t.isFeatured,
    posterUrl: s(t.posterUrl), bannerUrl: s(t.bannerUrl), thumbnailUrl: s(t.thumbnailUrl), logoUrl: s(t.logoUrl),
    metaTitle: s(t.metaTitle), metaDescription: s(t.metaDescription),
    genreIds: (t.genres ?? []).map((x) => x.id), categoryIds: (t.categories ?? []).map((x) => x.id),
    languageIds: (t.languages ?? []).map((x) => x.id), audioLanguageIds: (t.audioLanguages ?? []).map((x) => x.id),
    credits: (t.credits ?? []).map((c) => ({ personId: c.person.id, name: c.person.name, role: c.role, characterName: s(c.characterName) })),
  };
}

export function toBody(f, type) {
  const text = (v) => v.trim() || null;
  const num = (v) => (String(v).trim() === "" ? null : Number(v));
  const body = {
    title: f.title.trim(), shortSynopsis: text(f.shortSynopsis), synopsis: text(f.synopsis),
    releaseYear: num(f.releaseYear), releaseDate: f.releaseDate || null,
    originalLanguageId: f.originalLanguageId || null, ageRating: f.ageRating, contentWarnings: f.contentWarnings,
    accessTypes: f.accessTypes, downloadsAllowed: f.downloadsAllowed, isComingSoon: f.isComingSoon, isFeatured: f.isFeatured,
    posterUrl: f.posterUrl || null, bannerUrl: f.bannerUrl || null, thumbnailUrl: f.thumbnailUrl || null, logoUrl: f.logoUrl || null,
    metaTitle: text(f.metaTitle), metaDescription: text(f.metaDescription),
    genreIds: f.genreIds, categoryIds: f.categoryIds, languageIds: f.languageIds, audioLanguageIds: f.audioLanguageIds,
    credits: f.credits.map((c) => ({ personId: c.personId, role: c.role, ...(c.role === "cast" && c.characterName.trim() && { characterName: c.characterName.trim() }) })),
  };
  if (f.slug.trim()) body.slug = f.slug.trim();
  if (type === "movie") body.durationSeconds = f.durationMinutes.trim() === "" ? null : Math.round(Number(f.durationMinutes) * 60);
  if (f.accessTypes.includes("rent")) { body.rentPrice = num(f.rentPrice); body.rentWindowHours = num(f.rentWindowHours); }
  if (f.accessTypes.includes("buy")) body.buyPrice = num(f.buyPrice);
  if (f.downloadsAllowed) body.downloadExpiryDays = num(f.downloadExpiryDays) ?? 7;
  return body;
}

/** Only what changed. A change of access types sends the offered prices with it. */
export function patchBody(base, form, type) {
  const next = toBody(form, type);
  const changes = changedFields(toBody(base, type), next);
  if (changes.accessTypes) for (const k of ["rentPrice", "rentWindowHours", "buyPrice"]) if (next[k] !== undefined) changes[k] = next[k];
  return changes;
}

export function formErrors(f, type) {
  const err = { ...pricingErrors(f) };
  if (!f.title.trim()) err.title = "Enter a title.";
  if (f.slug.trim() && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug.trim())) err.slug = "Use lowercase English letters, numbers and dashes.";
  const y = String(f.releaseYear).trim();
  if (y && !/^(18|19|20|21)\d\d$/.test(y)) err.releaseYear = "Enter a 4-digit year.";
  if (type === "movie" && f.durationMinutes.trim() && !(Number(f.durationMinutes) > 0)) err.durationMinutes = "Enter the length in minutes.";
  if (f.downloadsAllowed) {
    const d = Number(f.downloadExpiryDays);
    if (!Number.isInteger(d) || d < 1 || d > 30) err.downloadExpiryDays = "Between 1 and 30 days.";
  }
  return err;
}
