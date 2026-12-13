// Pure rules over the season data: results from our side, goalie averages, who played a game,
// player game logs, season and career totals. No Astro imports, so everything here is unit-tested
// (derive.test.ts); src/lib/data.ts feeds it the JSON files.
import type { Game, GoalieStat, Pair, Result, Season, SkaterStat } from "./types";

/** Goals for and against from our side. */
export const oursAgainst = (g: Game, score: Pair | null = g.score): Pair | null => {
  if (!score || !g.ours) return null;
  return g.ours === "home" ? [score[0], score[1]] : [score[1], score[0]];
};

/** PR (průměr) = goals against per 60 minutes, two decimals; null without minutes. */
export const gaa = (min: number | null | undefined, ga: number | null | undefined): number | null =>
  min && ga != null ? Math.round((ga / (min / 60)) * 100) / 100 : null;

/** Games that count: played (score known) and not annulled. */
export const counted = (games: Game[]): Game[] => games.filter((g) => g.score && g.result && !g.annulled);

export interface Record { gp: number; w: number; d: number; l: number; gf: number; ga: number }
export const record = (games: Game[]): Record => {
  const r: Record = { gp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
  for (const g of counted(games)) {
    const s = oursAgainst(g)!;
    r.gp += 1;
    r[g.result!] += 1;
    r.gf += s[0];
    r.ga += s[1];
  }
  return r;
};

const ourEvents = (g: Game, id: string): { g: number; a: number; pim: number; any: boolean } => {
  let goals = 0, assists = 0, pim = 0, any = false;
  for (const x of g.goals ?? []) {
    if (!x.ours) continue;
    if (x.scorer?.id === id) { goals += 1; any = true; }
    if (x.assists.some((a) => a.id === id)) { assists += 1; any = true; }
  }
  if (!g.goals) for (const s of (g.ours ? g.scorers?.[g.ours] : null) ?? []) if (s.id === id) { goals += s.goals; any = true; }
  for (const p of g.penalties ?? []) if (p.ours && p.player?.id === id) { pim += p.minutes ?? 0; any = true; }
  for (const k of g.goalies ?? []) if (k.ours && k.id === id) any = true;
  return { g: goals, a: assists, pim, any };
};

/**
 * Did the player play this game? true: the sheet proves it (marked line-up, or a goal, assist,
 * penalty or goalie entry); false: struck out or not listed on a marked line-up; null: listed on a
 * sheet that does not mark who played, or no sheet at all.
 */
export const played = (g: Game, id: string): boolean | null => {
  if (ourEvents(g, id).any) return true;
  const row = g.lineup?.players.find((p) => p.id === id);
  if (!g.lineup) return null;
  if (!row) return g.lineup.marked ? false : null;
  if (row.struck) return false;
  return g.lineup.marked ? true : null;
};

export interface LogRow { game: Game; certain: boolean; number: number | null; g: number; a: number; pim: number; result: Result | null; score: Pair | null }
/** Games of the player from the sheets: certain ones and those where the sheet only lists him. */
export const gameLog = (games: Game[], id: string): LogRow[] =>
  games.flatMap((game) => {
    const p = played(game, id);
    const listed = game.lineup?.players.some((x) => x.id === id && !x.struck) ?? false;
    if (p === false || (p === null && !listed)) return [];
    const e = ourEvents(game, id);
    const number = game.lineup?.players.find((x) => x.id === id)?.number ?? null;
    return [{ game, certain: p === true, number, g: e.g, a: e.a, pim: e.pim, result: game.annulled ? null : game.result, score: oursAgainst(game) }];
  });

/** W / D / L of the games the player is proven to have played (marked line-ups only). */
export const skaterRecord = (games: Game[], id: string): { known: number; w: number; d: number; l: number } => {
  const r = { known: 0, w: 0, d: 0, l: 0 };
  for (const g of counted(games)) {
    if (!g.lineup?.marked || played(g, id) !== true) continue;
    r.known += 1;
    r[g.result!] += 1;
  }
  return r;
};

/** Seasons in which a game had a marked line-up: only there skater W/D/L make sense. */
export const hasMarkedLineups = (games: Game[]): boolean => games.some((g) => g.lineup?.marked);

export interface SeasonLine { season: Season; skater: SkaterStat | null; goalie: GoalieStat | null; interim: boolean; number: number | null; rosterOnly: boolean; sheetGames: number; /** Games the player is proven to have played whose results were annulled (2015/16). */ annulledGames: number }
/** One row per season the player appears in (statistics, roster or a proven game). */
export const playerSeasons = (seasons: Season[], id: string): SeasonLine[] =>
  seasons.flatMap((season) => {
    const skater = season.stats?.skaters.find((r) => r.id === id) ?? null;
    const goalie = season.stats?.goalies.find((r) => r.id === id) ?? null;
    const interimRow = season.stats?.interim?.find((r) => r.id === id) ?? null;
    const roster = season.roster?.find((r) => r.id === id) ?? null;
    const sheetGames = counted(season.games).filter((g) => played(g, id) === true).length;
    const annulledGames = season.games.filter((g) => g.annulled && played(g, id) === true).length;
    if (!skater && !goalie && !interimRow && !roster && !sheetGames && !annulledGames) return [];
    return [{
      season, skater: skater ?? interimRow, goalie, interim: !skater && !!interimRow,
      number: goalie?.number ?? skater?.number ?? interimRow?.number ?? roster?.number ?? null,
      rosterOnly: !skater && !goalie && !interimRow, sheetGames, annulledGames,
    }];
  });

export interface Totals { seasons: number; gp: number; g: number; a: number; pts: number; pim: number }
export const careerTotals = (lines: SeasonLine[]): Totals => {
  const t: Totals = { seasons: 0, gp: 0, g: 0, a: 0, pts: 0, pim: 0 };
  for (const l of lines) {
    const r = l.goalie ?? l.skater;
    if (!r) continue;
    t.seasons += 1;
    t.gp += r.gp ?? 0;
    t.g += r.g ?? 0;
    t.a += r.a ?? 0;
    t.pts += r.pts ?? (r.g ?? 0) + (r.a ?? 0);
    t.pim += r.pim ?? 0;
  }
  return t;
};

/** All-time scoring of the seasons with statistics, best first (points, then goals, then fewer games). */
export const allTimeScoring = (seasons: Season[]): (Totals & { id: string; name: string })[] => {
  const by = new Map<string, Totals & { id: string; name: string }>();
  for (const s of seasons) {
    for (const r of s.stats?.skaters ?? []) {
      if (!r.id) continue;
      const t = by.get(r.id) ?? { id: r.id, name: r.name ?? r.id, seasons: 0, gp: 0, g: 0, a: 0, pts: 0, pim: 0 };
      t.seasons += 1;
      t.gp += r.gp ?? 0;
      t.g += r.g ?? 0;
      t.a += r.a ?? 0;
      t.pts += r.pts ?? 0;
      t.pim += r.pim ?? 0;
      by.set(r.id, t);
    }
  }
  return [...by.values()].sort((x, y) => y.pts - x.pts || y.g - x.g || x.gp - y.gp || x.name.localeCompare(y.name, "cs"));
};

export interface GoalieTotals { id: string; name: string; seasons: number; gp: number; min: number; ga: number; w: number; d: number; l: number; so: number }
/** Goalies of every season with statistics added up, most minutes first. */
export const allTimeGoalies = (seasons: Season[]): GoalieTotals[] => {
  const by = new Map<string, GoalieTotals>();
  for (const s of seasons) {
    for (const r of s.stats?.goalies ?? []) {
      if (!r.id) continue;
      const t = by.get(r.id) ?? { id: r.id, name: r.name ?? r.id, seasons: 0, gp: 0, min: 0, ga: 0, w: 0, d: 0, l: 0, so: 0 };
      t.seasons += 1;
      t.gp += r.gp ?? 0;
      t.min += r.min ?? 0;
      t.ga += r.ga ?? 0;
      t.w += r.w ?? 0;
      t.d += r.d ?? 0;
      t.l += r.l ?? 0;
      t.so += r.so ?? 0;
      by.set(r.id, t);
    }
  }
  return [...by.values()].sort((x, y) => y.min - x.min || x.name.localeCompare(y.name, "cs"));
};

/** "2013-14" for a date: seasons run from August to July. */
export const seasonOf = (date: string): string => {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const start = m >= 8 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
};

/** Decade label for the chronicle: "1990s" -> "1990–1999" etc. */
export const decadeOf = (seasonId: string): number => Math.floor(Number(seasonId.slice(0, 4)) / 10) * 10;
