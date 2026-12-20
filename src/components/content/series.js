/** Shared bits for seasons and episodes (CONTENT_API.md, part 3). */
import { api } from "@/lib/client";
import { asList } from "@/components/list";

export const seasonsQuery = (titleId) => ({ queryKey: ["seasons", titleId], queryFn: async () => asList(await api.seasons.list(titleId)) });
export const episodesQuery = (seasonId) => ({ queryKey: ["episodes", seasonId], queryFn: async () => asList(await api.episodes.list(seasonId)) });
export const seasonLabel = (s) => (s.seasonNumber === 0 ? "Specials" : `Season ${s.seasonNumber}`) + (s.name ? `: ${s.name}` : "");
export const whole = (v) => v === "" || /^\d+$/.test(v);
