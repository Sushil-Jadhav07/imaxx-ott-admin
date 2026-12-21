/**
 * Ad settings for one platform (/admin/ads/settings). `config` is passed to the apps as it is, so the form edits
 * only the keys the API describes and only when the admin changes them; every other key stays untouched.
 */
const TEXT = { appId: ["admob", "appId"], bannerUnitId: ["admob", "bannerUnitId"], interstitialUnitId: ["admob", "interstitialUnitId"], clientId: ["adsense", "clientId"], vastTagUrl: ["ima", "vastTagUrl"] };
const NUMBERS = ["midrollEveryMinutes", "interstitialEveryNScreens"];
const FLAGS = ["preroll", "postroll"];

export function adsForm(setting) {
  const c = setting?.config ?? {};
  return {
    enabled: !!setting?.enabled,
    ...Object.fromEntries(Object.entries(TEXT).map(([k, [group, key]]) => [k, String(c[group]?.[key] ?? "")])),
    slotIds: Object.entries(c.adsense?.slotIds ?? {}).map(([k, v]) => `${k}=${v}`).join("\n"),
    ...Object.fromEntries(NUMBERS.map((k) => [k, String(c[k] ?? "")])),
    ...Object.fromEntries(FLAGS.map((k) => [k, !!c[k]])),
  };
}

const slotLines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean).map((line) => { const at = line.indexOf("="); return at < 0 ? [line, ""] : [line.slice(0, at).trim(), line.slice(at + 1).trim()]; });

/** The config to save: the saved one with the changed fields applied. An emptied field removes its key. */
export function adsConfig(f, saved = {}) {
  const config = JSON.parse(JSON.stringify(saved ?? {}));
  const before = adsForm({ config: saved });
  const put = (group, key, value) => {
    if (value === undefined) { if (config[group]) delete config[group][key]; } else (config[group] ??= {})[key] = value;
    if (config[group] && !Object.keys(config[group]).length) delete config[group];
  };
  for (const [k, [group, key]] of Object.entries(TEXT)) if (f[k] !== before[k]) put(group, key, f[k].trim() || undefined);
  if (f.slotIds !== before.slotIds) { const rows = slotLines(f.slotIds); put("adsense", "slotIds", rows.length ? Object.fromEntries(rows) : undefined); }
  for (const k of NUMBERS) if (f[k] !== before[k]) { if (f[k].trim()) config[k] = Number(f[k]); else delete config[k]; }
  for (const k of FLAGS) if (f[k] !== before[k]) config[k] = f[k];
  return config;
}

export function adsErrors(f) {
  const err = {};
  for (const k of NUMBERS) if (f[k].trim() && !(Number.isInteger(Number(f[k])) && Number(f[k]) >= 1)) err[k] = "A whole number, 1 or more.";
  if (f.vastTagUrl.trim() && !/^https?:\/\/\S+$/i.test(f.vastTagUrl.trim())) err.vastTagUrl = "Enter a full address starting with https://";
  if (slotLines(f.slotIds).some(([k, v]) => !k || !v)) err.slotIds = "One slot per line, written as name=id.";
  return err;
}

/** True when saving would switch ads off or drop a value the platform has now. */
export function removesAds(setting, enabled, config) {
  const keys = (o, prefix = "") => Object.entries(o ?? {}).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [prefix + k]));
  const next = new Set(keys(config));
  return (!!setting?.enabled && !enabled) || keys(setting?.config).some((k) => !next.has(k));
}
