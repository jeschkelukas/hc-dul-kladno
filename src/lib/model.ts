// View models shared by the current season (GameStats) and the archive (old website), so every page
// and component renders both the same way.
import { dict } from "../i18n";
import type { Score } from "./schema";

export type { Score };
export type Side = "home" | "away";
export type Result = "w" | "d" | "l";
export type MatchStatus = "upcoming" | "live" | "played" | "postponed" | "unknown";

export interface Goal {
  period: number; // 0..2 periods, 3 overtime, 4 shoot-out
  time: string; // time within the period ("8:46")
  clock: string | null; // GameStats running clock ("23:46")
  side: Side;
  ours: boolean;
  score: Score; // running score, home:away
  scorer: string | null; // "First Last"
  assists: string[];
}

export interface LineupPlayer {
  number: string;
  name: string; // "First Last"
  gsName: string; // GameStats "Last First"
  id: string | null;
  position: string;
  g: number;
  a: number;
  pim: number;
  goalie?: { ga: number; avg: number | null; gp: number | null };
}

export interface Lineup {
  team: string;
  ours: boolean;
  players: LineupPlayer[];
}

export interface MatchNote {
  player: string | null; // "First Last"
  number: string | null;
  text: string;
  /** The player's goal the note is about, running score HC Lány first ("9:1"), and its timeline label. */
  goal?: string | null;
  badge?: string | null;
}

export interface Exhibition {
  label: string;
  edition?: number;
  venue: string;
  place: string;
  map?: string;
  ice?: string;
  bus?: string; // departure of the club bus from Lány
  article?: string;
}

export interface MatchView {
  key: string; // unique across the site
  slug: string | null; // /zapas/<slug>/ when a detail page exists
  seasonId: string;
  competitionId: string;
  competition: string; // league label
  team: string; // our team in this competition ("HC Lány", "HC Lány B")
  date: string | null;
  time: string | null;
  planned: { date: string; time: string | null } | null; // original date of a moved game
  round: string | null;
  home: string;
  away: string;
  ours: Side | null;
  opponent: string;
  score: Score | null;
  scoreNote: string | null;
  status: MatchStatus;
  result: Result | null;
  liveNote: string | null;
  exhibition: Exhibition | null;
  venue: string | null;
  periods: Score[] | null; // home:away
  periodsEstimated: boolean;
  penalties: Score | null; // home:away
  notes: MatchNote[];
  goals: Goal[] | null;
  lineups: Lineup[] | null;
  scorers: { name: string; g: number; a: number; pts: number }[];
  gamestatsUrl: string | null;
  reportSlug: string | null;
  /** Scorers, periods and penalties as written in the club's report (archive games). */
  report: ReportView | null;
  /** Free note from the old schedule ("víkend 28.–29. 10. 2006"). */
  note?: string | null;
  source: "gamestats" | "archive";
  halfBreak?: boolean;
}

export const resultOf = (score: Score | null, ours: Side | null): Result | null => {
  if (!score || !ours) return null;
  const diff = ours === "home" ? score[0] - score[1] : score[1] - score[0];
  return diff > 0 ? "w" : diff < 0 ? "l" : "d";
};

/** Result letters and words of the current language (V/R/P, W/T/L): src/i18n. */
export const RESULT_LETTER = new Proxy({} as Record<Result, string>, { get: (_, k) => dict().result.letter[k as Result] });
export const RESULT_WORD = new Proxy({} as Record<Result, string>, { get: (_, k) => dict().result.word[k as Result] });

/** Lány-first pair -> home:away. */
export const orient = (pair: Score, ours: Side | null): Score => (ours === "away" ? [pair[1], pair[0]] : pair);

export const parsePair = (text: unknown): Score | null => {
  const m = /^\s*(\d+)\s*:\s*(\d+)\s*$/.exec(String(text ?? ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
};

export const PERIOD_NAMES = ["1. třetina", "2. třetina", "3. třetina", "Prodloužení", "Nájezdy"];

export interface ReportView {
  goals: { scorer: string; assists: string[] }[]; // Lány goals, names as the club wrote them
  periods: Score[] | null; // home:away
  penalties: Score | null; // home:away
  raw: string[];
  /** Results site the goals and periods come from (archive games), instead of a club report. */
  source?: string | null;
}

/** Which parts of a moved game's kick-off changed: the date, the time (both false when not moved). */
export const movedParts = (m: Pick<MatchView, "planned" | "date" | "time">) => ({
  date: !!m.planned && m.planned.date !== m.date,
  time: !!m.planned?.time && m.planned.time !== m.time,
});
