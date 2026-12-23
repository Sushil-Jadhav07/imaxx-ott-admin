/** Content pages (/admin/pages): form <-> body and client checks. Pure, so it can be tested in Node. */
export const PAGE_TITLE_MIN = 2;
export const PAGE_TITLE_MAX = 120;
export const PAGE_BODY_MAX = 100000;

export const pageForm = (p) => ({ title: p?.title ?? "", body: p?.body ?? "" });

/** { field: message }. A page needs a title and some text before it can be saved. */
export function pageErrors(f) {
  const err = {}; const title = f.title.trim();
  if (title.length < PAGE_TITLE_MIN) err.title = `Enter a title of at least ${PAGE_TITLE_MIN} characters.`;
  else if (title.length > PAGE_TITLE_MAX) err.title = `The title can be at most ${PAGE_TITLE_MAX} characters.`;
  if (!f.body.trim()) err.body = "Write the page text.";
  else if (f.body.length > PAGE_BODY_MAX) err.body = `The text can be at most ${PAGE_BODY_MAX.toLocaleString("en-IN")} characters.`;
  return err;
}

/** Only what changed. A new page sends both fields (the server needs them to create it). */
export function pageChanges(saved, f, { isNew = false } = {}) {
  const out = {};
  if (isNew || f.title.trim() !== (saved?.title ?? "")) out.title = f.title.trim();
  if (isNew || f.body !== (saved?.body ?? "")) out.body = f.body;
  return out;
}

export const PAGE_MESSAGES = {
  PAGE_INCOMPLETE: "A new page needs a title and some text.",
  PAGE_NOT_FOUND: "This page no longer exists.",
  NOT_FOUND: "This page no longer exists.",
  PERMISSION_DENIED: "Your role can read pages but not change them.",
};

