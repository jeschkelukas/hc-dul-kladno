// Data contract for everything under data/. The site reads these files at build time; the
// scripts in scripts/ write them. Keep this file in sync with the writers.
//
// Conventions
// - Dates are "YYYY-MM-DD", times "HH:MM" (Europe/Prague local time).
// - Scores are [home, away] unless a field says "Lány-first".
// - Season ids are "2022-23"; labels "2022/23".
// - Player names are "First Last" ("Lukáš Jeschke"). GameStats writes "Last First"; converters
//   turn it around. `nameRaw` keeps the spelling of the source when it differed.
// - Team names: our team is always written "HC Lány" (archive tables may say "HC LÁNY",
//   "Lány", "HC Lány A"…; the A/B/dorost team is in the competition, not the name).

export type Score = [number, number];

// ---------------------------------------------------------------- seasons (data/seasons/)

/** data/seasons/index.json: every season from 2006/07 to the current one, oldest first. */
export interface SeasonIndexEntry {
  id: string; // "2006-07"
  label: string; // "2006/07"
  /** archived: has data/seasons/<id>.json; cancelled: not played (2020/21, covid);
   *  current: comes from GameStats; missing: the old site has no page for it. */
  status: "archived" | "cancelled" | "current" | "missing";
  note?: string;
  sourceUrl?: string;
}

/** data/seasons/<id>.json: one archived season, parsed from the old site's season page. */
export interface ArchiveSeason {
  id: string;
  label: string;
  sourceUrl: string;
  /** Free text from the season page (markdown), e.g. a summary or final placing. */
  intro?: string;
  competitions: ArchiveCompetition[];
  /** Tournaments for the A. Bechyně challenge cup and similar one-off events in that season. */
  tournaments?: ArchiveTournament[];
}

export interface ArchiveCompetition {
  /** Slug unique within the season: "a", "b", "dorost", "zaci", "amhl-slany", "bnb-cup". */
  id: string;
  /** Our team in this competition: "HC Lány", "HC Lány A", "HC Lány B", "HC Lány dorost". */
  team: string;
  /** League name as the old site writes it, or null if unknown. */
  league: string | null;
  matches: ArchiveMatch[];
  standings: ArchiveStanding[] | null;
  /** Note under the table (e.g. a row computed from the schedule), set by scripts/archive-check.mjs. */
  standingsNote?: string;
  scoring: ArchiveScoringLine[] | null;
  goalies: ArchiveGoalieLine[] | null;
  roster: ArchiveRosterLine[] | null;
  trainings: ArchiveTraining[] | null;
  /** Any other table on the page that does not fit above, kept verbatim. */
  extraTables: RawTable[];
  /** Team staff of the season (club archive only). */
  staff?: StaffMember[];
  /** Sources of data added from outside the old website: URLs or "archiv-klubu" (club archive). */
  sources?: string[];
}

export interface ArchiveMatch {
  round: string | null; // "1. kolo", "semifinále"
  date: string | null;
  time: string | null;
  home: string;
  away: string;
  score: Score | null; // home:away; null = not played / unknown
  /** "pp" (overtime), "sn" (shoot-out), "kont." (forfeit), "odloženo", …; null if none. */
  scoreNote: string | null;
  venue: string | null;
  /** Verbatim result cell, for the migration report and debugging. */
  rawResult: string;
  /** Free note ("víkend 28.–29. 10. 2006"). */
  note?: string | null;
  /** Our goals, periods and penalties from the club archive (data/manual/club-archive.json) or a
   *  results site; periods and penalties home:away. `source`: the results site's page (e.g.
   *  vysledky.com), absent for the club archive. */
  report?: { goals: { scorer: string; assists: string[] }[]; periods: Score[] | null; penalties: Score | null; source?: string | null } | null;
}

/** Coach, team manager… of one team in one season (club archive). */
export interface StaffMember {
  role: "coach" | "manager" | "captain" | "kit";
  name: string;
}

export interface ArchiveStanding {
  rank: number | null;
  team: string;
  gp: number | null;
  w: number | null;
  d: number | null;
  l: number | null;
  otw?: number | null;
  otl?: number | null;
  gf: number | null;
  ga: number | null;
  pts: number | null;
  /** Verbatim row keyed by the old column header ("POŘ", "UTK", "SKÓRE", …). */
  raw: Record<string, string>;
}

export interface ArchiveScoringLine {
  rank: number | null;
  name: string; // "First Last"
  nameRaw: string; // as written on the old site
  number: string | null;
  position: string | null; // "Útočník", "Obránce", "Brankář" when known
  gp: number | null;
  g: number | null;
  a: number | null;
  pts: number | null;
  pim: number | null;
}

export interface ArchiveGoalieLine {
  name: string;
  nameRaw: string;
  gp: number | null;
  ga: number | null; // goals against
  gaa: number | null; // goals against per game
  so: number | null; // shutouts
  /** Save percentage, when the club's records have shots (club archive). */
  svp?: number | null;
  raw: Record<string, string>;
}

export interface ArchiveRosterLine {
  name: string;
  nameRaw: string;
  number: string | null;
  position: string | null;
  stick?: string | null; // "L" / "P" when the roster had it
}

export interface ArchiveTraining {
  date: string | null;
  time: string | null;
  place: string | null;
  note: string | null;
}

export interface ArchiveTournament {
  title: string; // "Turnaj o putovní pohár A. Bechyně 2011"
  date: string | null;
  text?: string; // markdown
  matches: ArchiveMatch[];
  standings: ArchiveStanding[] | null;
  extraTables: RawTable[];
}

export interface RawTable {
  title: string;
  columns: string[];
  rows: string[][];
}

// ---------------------------------------------------------------- news (src/content/news/)

/** Frontmatter of src/content/news/<slug>.md (validated in src/content.config.ts). */
export interface NewsFrontmatter {
  title: string;
  date: string; // publish date
  category: "hc-lany" | "bnb-cup" | "klub" | "ostatni";
  sourceUrl: string; // the old article
  cover?: string; // relative path to an image in src/assets/news/<slug>/
  excerpt?: string;
  /** Present when the article is a match report; parsed from "Branky: …", "Třetiny: …". */
  report?: MatchReport;
}

/** A match report parsed from an old article. Values in the club's own notation are Lány-first. */
export interface MatchReport {
  /** Date of the match if the article states it, else null (the site matches by publish date). */
  matchDate: string | null;
  opponent: string;
  /** Lány-first, as the club writes it ("HC Lány – Sýkořice 6:10" → [6, 10]). */
  score: Score;
  /** Lány-first per period, e.g. [[3,1],[3,2],[1,4]]. */
  periods: Score[] | null;
  /** Lány-first ("Vyloučení: 3:0" → [3, 0]). */
  penalties: Score | null;
  /** Our goals in order ("Ungrman (Jeschke)"): names as written (usually surnames only). */
  goals: { scorer: string; assists: string[] }[];
  /** The verbatim lines the values were parsed from. */
  raw: string[];
}

// ---------------------------------------------------------------- club (data/club/)

export interface CommitteeMember {
  name: string;
  roles: string[];
  photo: string | null; // file name in src/assets/club/committee/
}

export interface DocumentItem {
  title: string;
  /** Path under public/, e.g. "/dokumenty/stanovy-hc-lany.pdf". */
  file: string;
  bytes: number;
  note?: string; // "část 1 ze 3"
  group?: string; // "Pravidla ledního hokeje"
}

export interface MinutesItem {
  date: string | null; // date of the meeting
  title: string;
  file?: string; // PDF under public/ if the minutes are a document
  withheld?: boolean; // the document carries personal data and is not published
  body?: string; // markdown if the minutes are text
  sourceUrl: string;
}

export interface Partner {
  name: string;
  url: string | null;
  main?: boolean;
  logo?: string | null; // file in src/assets/club/partners/
}

export interface LinkItem {
  title: string;
  url: string;
}

// ---------------------------------------------------------------- gallery (data/gallery/)

export interface Album {
  slug: string;
  title: string;
  description?: string;
  date?: string | null;
  sourceUrl: string;
  /** Files in src/assets/gallery/<slug>/, in the old album's order. */
  photos: { file: string; caption?: string }[];
  /** Folder structure of the old website: the album this one was nested in, and its sub-albums. */
  parent?: string;
  children?: string[];
}

export interface ExternalAlbum {
  title: string;
  url: string; // Rajče album or YouTube playlist
  kind: "rajce" | "youtube";
  date?: string | null;
  count?: number | null;
  thumbnail?: string | null; // file in src/assets/gallery/external/ if a preview could be saved
}

/** A single video from the club's YouTube channel (data/gallery/videos.json, scripts/media/update.mjs). */
export interface VideoItem { id: string; title: string; url: string; date?: string | null; thumbnail?: string | null }
