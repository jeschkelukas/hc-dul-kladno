// Small display helpers shared by pages and components (links, labels, sources).
import type { Game, Source } from "./types";
import { formatDate } from "./format";
import { locale } from "../i18n";
import { playerById } from "./data";

export const gameHref = (g: Pick<Game, "slug">): string | null => (g.slug ? `/zapas/${g.slug}/` : null);
export const playerHref = (id: string | null | undefined): string | null => (id && playerById(id) ? `/hrac/${id}/` : null);
export const seasonLabel = (id: string) => id.replace("-", "/");

/** "so 21. 12. 2013" or the date note ("víkend 30.–31. 10. 2004") for games without a date. */
export const gameDate = (g: Game, opts: { weekday?: boolean; year?: boolean } = {}): string =>
  g.date ? formatDate(g.date, opts) : g.dateNote ?? "";

/** "HC Důl Kladno – HC Lány 5:4" */
export const gameTitle = (g: Game): string => `${g.home} – ${g.away}${g.score ? ` ${g.score[0]}:${g.score[1]}` : ""}`;

export const sourceLabel = (s: Source): string => (locale() === "en" ? s.labelEn : s.label);

/** Name of a player from the data (first last), or the raw name. */
export const personName = (ref: { name: string | null; id: string | null } | null | undefined): string => {
  if (!ref) return "?";
  const p = playerById(ref.id);
  return p ? `${p.first} ${p.last}` : ref.name ?? "?";
};
