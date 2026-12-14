/**
 * Optional, READ-ONLY TMDB adapter. Server-side only: the token never reaches the browser, logs or Git.
 * Falls back to local fixtures when the token is unset, the network fails, nothing matches, or TMDB rate-limits.
 * Docs: https://developer.themoviedb.org/docs/getting-started (Bearer API Read Access Token, https://api.themoviedb.org/3).
 */
export interface MetaSuggestion { externalId: string; name: string; synopsis: string; year: number; genres: string[]; language: string; posterUrl?: string; backdropUrl?: string; type: "movie" | "series" }
export interface MetaResult { source: "tmdb" | "fixture"; items: MetaSuggestion[]; note?: string }

export const TMDB_API = "https://api.themoviedb.org/3";
/** TMDB serves images from this host. Documented sizes: posters w500/w780, backdrops w780/w1280, profiles w185. */
export const TMDB_IMG = "https://image.tmdb.org/t/p/";
export const tmdbImg = (size: string, p?: string | null) => (p ? `${TMDB_IMG}${size}${p}` : undefined);

/** TMDB genre names mapped onto the genres this app uses. Unlisted names are dropped. */
export const GENRE_MAP: Record<string, string> = {
  Action: "Action", Adventure: "Action", Western: "Action", "Action & Adventure": "Action", Animation: "Animation", Comedy: "Comedy", Crime: "Crime", Documentary: "Documentary",
  Drama: "Drama", History: "Drama", War: "Drama", "War & Politics": "Drama", Family: "Family", Kids: "Family", Fantasy: "Sci-Fi", "Sci-Fi & Fantasy": "Sci-Fi", "Science Fiction": "Sci-Fi",
  Horror: "Horror", Music: "Music", Mystery: "Thriller", Thriller: "Thriller", Romance: "Romance", "TV Movie": "Drama", Soap: "Drama", Reality: "Documentary", Talk: "Documentary", News: "Documentary",
};
export const LANG: Record<string, string> = { hi: "Hindi", en: "English", ta: "Tamil", te: "Telugu", bn: "Bengali", mr: "Marathi" };

const FIXTURES: MetaSuggestion[] = [
  { externalId: "fx-1", name: "Monsoon Letters", synopsis: "Fixture suggestion: a postman carries letters across a flooded district.", year: 2024, genres: ["Drama"], language: "Hindi", type: "movie" },
  { externalId: "fx-2", name: "Harbour Nights", synopsis: "Fixture suggestion: dockworkers uncover a smuggling ring.", year: 2023, genres: ["Crime", "Thriller"], language: "English", type: "series" },
  { externalId: "fx-3", name: "The Kite Season", synopsis: "Fixture suggestion: two rival kite-makers fall for each other.", year: 2022, genres: ["Romance"], language: "Hindi", type: "movie" },
];

export const tmdbEnabled = () => !!process.env.TMDB_READ_ACCESS_TOKEN;

export class TmdbError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** GET a TMDB v3 path. Retries on 429 (respecting Retry-After), 5xx and network errors. */
export async function tmdbGet<T = any>(path: string, params: Record<string, string | number | undefined> = {}, tries = 4): Promise<T> {
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) throw new TmdbError(0, "TMDB_READ_ACCESS_TOKEN is not set");
  const url = new URL(TMDB_API + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 12000);
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, accept: "application/json" }, signal: ctl.signal, cache: "no-store" });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) { last = new TmdbError(res.status, `TMDB returned ${res.status}`); await new Promise((r) => setTimeout(r, (Number(res.headers.get("retry-after")) || i + 1) * 1000)); continue; }
      if (res.status === 401) throw new TmdbError(401, "TMDB rejected the token. Check TMDB_READ_ACCESS_TOKEN.");
      if (!res.ok) throw new TmdbError(res.status, `TMDB returned ${res.status} for ${path}`);
      return (await res.json()) as T;
    } catch (e) {
      if (e instanceof TmdbError && e.status !== 429 && e.status < 500) throw e;
      last = e; await new Promise((r) => setTimeout(r, (i + 1) * 600));
    }
  }
  throw last instanceof Error ? last : new TmdbError(0, "Could not reach TMDB");
}

let genreNames: Record<number, string> | undefined;
export async function tmdbGenres(): Promise<Record<number, string>> {
  if (genreNames) return genreNames;
  const [m, t] = await Promise.all([tmdbGet<{ genres: { id: number; name: string }[] }>("/genre/movie/list", { language: "en" }), tmdbGet<{ genres: { id: number; name: string }[] }>("/genre/tv/list", { language: "en" })]);
  genreNames = Object.fromEntries([...m.genres, ...t.genres].map((g) => [g.id, g.name]));
  return genreNames;
}
export const mapGenres = (names: string[]) => [...new Set(names.map((n) => GENRE_MAP[n]).filter(Boolean))];

export async function tmdbSearch(q: string): Promise<MetaResult> {
  const fixture = (note: string): MetaResult => ({ source: "fixture", note, items: FIXTURES.filter((f) => !q || f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 5) });
  if (!tmdbEnabled()) return fixture("TMDB is not configured, showing local fixtures. Set TMDB_READ_ACCESS_TOKEN to enable it.");
  if (!q.trim()) return fixture("Type a title to search TMDB.");
  try {
    const [json, g] = await Promise.all([tmdbGet<{ results?: any[] }>("/search/multi", { query: q, include_adult: "false", language: "en-US", page: 1 }), tmdbGenres()]);
    const items = (json.results ?? []).filter((r) => r.media_type === "movie" || r.media_type === "tv").slice(0, 8).map((r): MetaSuggestion => ({
      externalId: String(r.id), name: r.title ?? r.name ?? "Untitled", synopsis: r.overview ?? "", year: Number(String(r.release_date ?? r.first_air_date ?? "").slice(0, 4)) || new Date().getFullYear(),
      genres: mapGenres((r.genre_ids ?? []).map((id: number) => g[id]).filter(Boolean)), language: LANG[r.original_language] ?? "English", type: r.media_type === "tv" ? "series" : "movie",
      posterUrl: tmdbImg("w500", r.poster_path), backdropUrl: tmdbImg("w1280", r.backdrop_path),
    }));
    if (!items.length) return fixture("TMDB found nothing for that search, showing local fixtures.");
    return { source: "tmdb", items };
  } catch (e) {
    return fixture(e instanceof TmdbError && e.status === 401 ? "TMDB rejected the token, showing local fixtures." : e instanceof TmdbError && e.status === 429 ? "TMDB rate limit reached, showing local fixtures. Try again shortly." : "Could not reach TMDB, showing local fixtures.");
  }
}
