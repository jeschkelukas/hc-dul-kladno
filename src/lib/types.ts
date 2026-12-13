// Shapes of the files in data/ (written by scripts/import/run.mjs; careers.json is also kept up to
// date by scripts/careers/update.mjs). Texts that differ by language are { cs, en } pairs.

export type Pair = [number, number];
export type Side = "home" | "away";
export type Result = "w" | "d" | "l";
export interface Text { cs: string; en: string }
export interface Source { label: string; labelEn: string; url?: string | null }

export interface PersonRef { name: string | null; id: string | null; number: number | null }

export interface Goal {
  period: number;
  /** Running clock "34:12" (0–60 min), null when the source gives no time. */
  clock: string | null;
  side: Side;
  ours: boolean;
  scorer: PersonRef | null;
  assists: PersonRef[];
  /** Score after this goal, home:away. */
  score: Pair;
  /** PP / SH / EN / PS (power play, short-handed, empty net, penalty shot) when the sheet marks it. */
  type: string | null;
  uncertain: boolean;
}

export interface Penalty {
  period: number;
  clock: string | null;
  side: Side;
  ours: boolean;
  player: PersonRef | null;
  minutes: number | null;
  offence: string | null;
  uncertain: boolean;
}

export interface LineupPlayer { number: number | null; name: string | null; id: string | null; goalie: boolean; captain: string | null; struck: boolean }

export interface Game {
  slug: string | null;
  seasonId: string;
  date: string | null;
  dateNote: string | null;
  time: string | null;
  venue: string | null;
  stage: Text | null;
  round: number | null;
  home: string;
  away: string;
  ours: Side | null;
  opponent: string;
  /** Official score, home:away (a forfeit's awarded score). */
  score: Pair | null;
  result: Result | null;
  /** Results annulled after the club withdrew (2015/16). */
  annulled: boolean;
  scoreNote: Text | null;
  /** Score on the ice when the official one is a forfeit. */
  onIce: Pair | null;
  shootout: Pair | null;
  periods: Pair[] | null;
  /** Number of penalties, home:away (club database). */
  penaltiesCount: Pair | null;
  /** Scorers without times (when no goal-by-goal record exists), per side. */
  scorers: Partial<Record<Side, { name: string | null; id: string | null; goals: number; note?: string | null }[] | null>> | null;
  goals: Goal[] | null;
  /** Our line-up from the game sheet. `marked`: the sheet shows who did not play (struck rows). */
  lineup: { marked: boolean; players: LineupPlayer[] } | null;
  goalies: (PersonRef & { side: Side; ours: boolean; from: string | null })[] | null;
  penalties: Penalty[] | null;
  /** Penalty minutes, home:away (sum of the sheet). */
  pim: Pair | null;
  /** News article id (src/content/news/) with the report. */
  report: string | null;
  stars: { rank: number; name: string; id: string | null; note: string }[] | null;
  links: { label: string; url: string }[];
  sheet: { confidence: { high: number; medium: number; low: number } } | null;
  notes: Text[];
  sources: Source[];
}

export interface TableRow { rank: number | null; team: string; ours: boolean; gp: number | null; w: number | null; d: number | null; l: number | null; gf: number | null; ga: number | null; pts: number | null; /** The team withdrew; its results were annulled. */ withdrawn?: boolean }
export interface Table {
  title: Text;
  final: boolean;
  rows: TableRow[] | null;
  /** Tables kept as published (columns differ): a play-off overview, a final order. */
  raw: { columns: string[]; rows: string[][] } | null;
  source: Source | null;
  alsoSource?: Source | null;
  note: Text | null;
}

export interface SkaterStat { id: string | null; name: string | null; number: number | null; gp: number | null; g: number | null; a: number | null; pts: number | null; pim: number | null }
export interface GoalieStat extends SkaterStat { min: number | null; ga: number | null; w: number | null; d: number | null; l: number | null; so: number | null }
export interface SeasonStats {
  columns: "full";
  skaters: SkaterStat[];
  goalies: GoalieStat[];
  /** Players missing from the final statistics, with their last interim row. */
  interim?: (SkaterStat & { asOf: string; source: Source })[];
  source: Source;
  published: string | null;
  notes: Text[];
}
export interface RosterEntry { id: string; number: number | null; position: "G" | "D" | "F" | null; captain: string | null; leftDuringSeason?: boolean; sheetOnly?: boolean }

export interface Placement { rank: number | null; of: number | null; cs: string; en: string; status?: "withdrawn" | "unfinished" }
export interface Season {
  id: string;
  label: string;
  competition: Text;
  placement: Placement;
  keyFact: Text;
  /** full: games, tables, statistics, rosters; results: all results; partial: some games/tables; placement: only the final place. */
  level: "full" | "results" | "partial" | "placement";
  gamesNote: Text | null;
  games: Game[];
  tables: Table[];
  phases: Text[];
  stats: SeasonStats | null;
  roster: RosterEntry[] | null;
  sources: Source[];
}
export interface SeasonIndexEntry { id: string; label: string; competition: Text; placement: Placement; keyFact: Text; level: Season["level"]; games: number; hasTable: boolean; hasStats: boolean }

export interface Player {
  slug: string;
  first: string;
  last: string;
  nickname: string | null;
  position: "G" | "D" | "F" | null;
  /** L / R (the old website wrote L / P). */
  stick: "L" | "R" | null;
  /** Only when the old website published it. */
  heightCm: number | null;
  /** Only when the old website published the birth date (never shown as a full date). */
  birthYear: number | null;
  photo: string | null;
  roles: string[];
  /** Known only from game sheets (not on the website's roster). */
  sheetOnly: boolean;
  sources: Source[];
}

export interface CareerRow {
  season: string;
  team: string;
  league: string | null;
  gp: number | null;
  g: number | null;
  a: number | null;
  pts: number | null;
  pim: number | null;
  goalie?: { gaa: number | null; svp: number | null } | null;
  source: string;
  sources?: string[];
  inProgress?: boolean;
  honours?: { cs: string; en: string; sources?: string[] }[];
}
export interface Career { hclanyUrl: string | null; active: boolean; rows: CareerRow[] }

export interface Album { slug: string; title: string; titleEn: string; date: string; game: string | null; note: string | null; source: string; photos: { file: string; caption?: string }[]; /** A related page outside the site (the press clipping: the club's farewell post). */ link?: { url: string; label: string; labelEn: string } }
