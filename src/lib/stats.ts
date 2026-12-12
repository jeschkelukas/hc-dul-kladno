// Scoring and goalie rows for the statistics pages, the same shape for GameStats and the archive.
import { currentPlayers, GOALIE } from "./current";
import { playerHref } from "./players";

export interface ScoringRow {
  rank: string | null; name: string; href: string | null; number: string | null; position: string | null;
  gp: number | null; g: number | null; a: number | null; pts: number | null; pim: number | null; leagueRank: string | null; photo: string | null;
}
export interface GoalieRow {
  name: string; href: string | null; number: string | null; gp: number | null; w: number | null; d: number | null; l: number | null;
  ga: number | null; gaa: number | null; so: number | null; photo: string | null;
  /** Save percentage (club archive records with shots). */
  svp?: number | null;
}

const byScoring = (x: ScoringRow, y: ScoringRow) =>
  (y.pts ?? -1) - (x.pts ?? -1) || (y.g ?? -1) - (x.g ?? -1) || (x.gp ?? 99) - (y.gp ?? 99) || x.name.localeCompare(y.name, "cs");

/**
 * Standard competition ranking ("1224"): players tied on points, goals and games share a number and
 * the next player skips the places they took (14., 14., 16.), as sports tables usually count.
 */
export const rankRows = (rows: ScoringRow[]): ScoringRow[] => {
  const sorted = [...rows].sort(byScoring);
  const key = (r: ScoringRow) => `${r.pts}|${r.g}|${r.gp}`;
  return sorted.map((r) => ({ ...r, rank: `${sorted.findIndex((x) => key(x) === key(r)) + 1}.` }));
};

export const currentScoring: ScoringRow[] = rankRows(currentPlayers
  .filter((p) => p.position !== GOALIE && (p.gp ?? 0) > 0)
  .map((p) => ({
    rank: null, name: p.name, href: playerHref(p.name), number: p.number == null ? null : String(p.number), position: p.position,
    gp: p.gp, g: p.g, a: p.a, pts: p.pts, pim: p.pim, leagueRank: p.leagueRank, photo: p.photo,
  })));

export const currentGoalies: GoalieRow[] = currentPlayers
  .filter((p) => p.goalie && p.goalie.gp > 0)
  .map((p) => ({ name: p.name, href: playerHref(p.name), number: p.number == null ? null : String(p.number), gp: p.goalie!.gp, w: p.goalie!.w, d: p.goalie!.d, l: p.goalie!.l, ga: p.goalie!.ga, gaa: p.goalie!.gaa, so: p.goalie!.so, photo: p.photo }))
  .sort((x, y) => (y.gp ?? 0) - (x.gp ?? 0) || (x.gaa ?? 99) - (y.gaa ?? 99));
