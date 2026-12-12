// The site's data, read once at build time: seasons (data/seasons/), players and their careers
// outside the club (data/players/), club texts (data/club/club.json). Lookups and cross-season views
// live here; the rules themselves are in derive.ts.
import type { Career, Game, Player, Season, SeasonIndexEntry, Text } from "./types";
import { locale } from "../i18n";
import clubJson from "../../data/club/club.json";
import playersJson from "../../data/players/players.json";
import careersJson from "../../data/players/careers.json";
import indexJson from "../../data/seasons/index.json";
import { counted, playerSeasons } from "./derive";

const files = import.meta.glob<{ default: Season }>("../../data/seasons/*-*.json", { eager: true });

/** All seasons, newest first. */
export const seasons: Season[] = Object.values(files).map((m) => m.default).sort((a, b) => b.id.localeCompare(a.id));
export const seasonIndex = indexJson as SeasonIndexEntry[];
export const seasonById = (id: string): Season | undefined => seasons.find((s) => s.id === id);

export const club = clubJson;
export const players = playersJson as Player[];
export const careers = careersJson as Record<string, Career>;
export const playerById = (id: string | null | undefined): Player | undefined => (id ? players.find((p) => p.slug === id) : undefined);
export const fullName = (p: Player) => `${p.first} ${p.last}`;

/** All games, oldest first. */
export const allGames: Game[] = seasons.flatMap((s) => s.games).sort((a, b) => (a.date ?? `${a.seasonId}`).localeCompare(b.date ?? `${b.seasonId}`));
/** Games with their own page (a date is needed for the address). */
export const gamesWithPage = allGames.filter((g): g is Game & { slug: string } => !!g.slug);
export const gameBySlug = (slug: string) => gamesWithPage.find((g) => g.slug === slug);
export const seasonsWithGames = seasons.filter((s) => s.games.length > 0);
export const seasonsWithTables = seasons.filter((s) => s.tables.length > 0);
export const seasonsWithStats = seasons.filter((s) => s.stats);
export const seasonsWithRoster = seasons.filter((s) => s.roster?.length);

/** The newest season with full data (the default of Zápasy, Statistiky, Soupiska). */
export const lastFullSeason = seasons.find((s) => s.level === "full")!;
/** The last game the club played (7 Mar 2015) and the last one that counted. */
export const lastGame = counted(allGames).at(-1)!;

/** Text of the current language from a { cs, en } pair. */
export const L = (t: Text | { cs: string; en: string } | null | undefined): string => (t ? (locale() === "en" ? t.en : t.cs) : "");

/** Players who appear in some season (profile pages). */
export const playersWithSeasons = players.filter((p) => playerSeasons(seasons, p.slug).length > 0);
