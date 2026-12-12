// @ts-check
// npm run careers:update — refreshes the current season of former HC Důl Kladno players who still play
// (data/players/careers.json, the "Kariéra mimo klub" table on their profiles), once a day from the
// GitHub Actions workflow "Careers refresh".
//
// Sources (data/players/careers-sources.json, confirmed identities only):
//   - HC Lány (BNB Cup): the public snapshot of hclany.cz, players matched by GameStats id (hclany.mjs);
//   - PHM Cup: the public HMS/Wootera API behind phmcup.cz (phm.mjs, from hc-lany-web);
//   - RHML: the public SportsPress API of rhml.cz (rhml.mjs, from hc-lany-web).
//
// Rules (the same as hc-lany-web's updaters, scripts/lib/external-rows.mjs):
//   - only rows of the current season that come from one of these sources are rewritten; older seasons
//     and rows from other sources (EliteProspects, hand-counted game reports …) are never touched, and
//     honours on a rewritten row are kept;
//   - numbers within a season never go down: a lower value, or a row the source no longer lists, keeps
//     the stored row;
//   - an unexpected response shape or any network problem → a warning, exit 0 and nothing written (no
//     source is applied half-way);
//   - idempotent: the file is written only when a row actually changed.
// `--dry-run` prints what would change without writing; `--force` ignores the 20-hour interval kept in
// data/players/careers-state.json (git-ignored). Plain Node, no dependencies (runs without `npm ci`).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { guardSeasonRows, mergeOwnedSeasonRows, seasonOfDate } from "../lib/external-rows.mjs";
import { isMain } from "../lib/is-main.mjs";
import { fetchSnapshot, isHclanyRow, parseSnapshot, playerRow } from "./hclany.mjs";
import { buildRows, fetchSeasonPhases, isPhmRow, pickCurrentSeason, seasonLabel as phmSeasonLabel } from "./phm.mjs";
import { fetchPlayers, isRhmlRow, parsePlayers, playerRows } from "./rhml.mjs";

/** @import { ExternalEntry } from "../lib/external-rows.mjs" */
/** @import { HclanyConfig } from "./hclany.mjs" */
/** @import { PhmConfig, PhmApiCompetition, PhmPhase } from "./phm.mjs" */
/** @import { RhmlConfig } from "./rhml.mjs" */

/**
 * A row of data/players/careers.json (src/lib/types.ts CareerRow).
 * @typedef {{ season: string, team: string, league: string | null, gp: number | null, g: number | null, a: number | null, pts: number | null, pim: number | null, goalie?: { gaa: number | null, svp: number | null } | null, source: string, sources?: string[], inProgress?: boolean, honours?: unknown } & Record<string, unknown>} CareerRow
 */
/** @typedef {{ hclanyUrl: string | null, active: boolean, rows: CareerRow[] }} Career */
/**
 * data/players/careers-sources.json
 * @typedef {object} SourcesConfig
 * @property {number} [timeoutMs]
 * @property {number} [minIntervalHours]
 * @property {string | null} [currentSeason] pins a season ("2026/27") instead of the one of today's date
 * @property {HclanyConfig} [hclany]
 * @property {PhmConfig} [phm]
 * @property {RhmlConfig} [rhml]
 */
/** @typedef {ExternalEntry & { _orig?: number }} Entry a row in the shared shape, with the index of the careers.json row it came from */

const ROOT = new URL("../../", import.meta.url).pathname;

/** @template T @param {string} f @param {T} fallback @returns {T} */
const readJson = (f, fallback) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : fallback);
/** @param {string} f @param {unknown} v */
const writeJson = (f, v) => writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
/** @param {unknown} e */
const errorMessage = (e) => (e instanceof Error ? e.message : String(e));

/**
 * careers.json row → the shared row shape ({ club, sources }) of scripts/lib/external-rows.mjs.
 * @param {CareerRow} r
 * @param {number} i
 * @returns {Entry}
 */
export const toEntry = (r, i) => ({
  season: r.season, club: r.team, league: r.league, gp: r.gp, g: r.g, a: r.a, pts: r.pts, pim: r.pim,
  gaa: r.goalie?.gaa ?? null, svp: r.goalie?.svp ?? null,
  sources: [...new Set([r.source, ...(r.sources ?? [])].filter(Boolean))],
  ...(r.honours ? { honours: r.honours } : {}), _orig: i,
});

/**
 * A fresh row in the shared shape → careers.json row. `inProgress` marks the current season.
 * @param {ExternalEntry} e
 * @param {boolean} inProgress
 * @returns {CareerRow}
 */
export const fromEntry = (e, inProgress) => {
  const sources = e.sources ?? [];
  const num = (/** @type {unknown} */ v) => (typeof v === "number" ? v : null);
  const gaa = num(e.gaa), svp = num(e.svp);
  return {
    season: String(e.season), team: String(e.club), league: typeof e.league === "string" ? e.league : null,
    gp: num(e.gp), g: num(e.g), a: num(e.a), pts: num(e.pts), pim: num(e.pim),
    ...(gaa != null || svp != null ? { goalie: { gaa, svp } } : {}),
    source: sources[0] ?? "", ...(sources.length > 1 ? { sources } : {}),
    ...(inProgress ? { inProgress: true } : {}),
    ...(e.honours ? { honours: e.honours } : {}),
  };
};

/**
 * One person's rows with the fresh rows of one source applied to `season`. Rows the source does not
 * own stay exactly as they were; owned rows of earlier seasons lose the "in progress" flag.
 * @param {CareerRow[]} rows
 * @param {string} season
 * @param {ExternalEntry[]} fresh rows of the season just read from the source
 * @param {(e: ExternalEntry) => boolean} owned
 * @param {(msg: string) => void} log
 * @returns {CareerRow[]}
 */
export const applySource = (rows, season, fresh, owned, log) => {
  const entries = rows.map(toEntry);
  const stored = entries.filter((e) => e.season === season && owned(e));
  // A source that does not publish penalty minutes (the HC Lány snapshot) keeps the stored ones.
  const withPim = fresh.map((r) => (r.pim !== undefined ? r : { ...r, pim: stored.find((s) => s.club === r.club && s.league === r.league)?.pim ?? null }));
  const { rows: guarded, kept } = guardSeasonRows(stored, withPim);
  for (const k of kept) log(k);
  const merged = /** @type {Entry[]} */ (mergeOwnedSeasonRows(entries, season, guarded, (e) => e.season === season && owned(e)));
  return merged.map((e) => {
    const orig = e._orig === undefined ? undefined : rows[e._orig];
    if (orig && e.season !== season && owned(e) && orig.inProgress) {
      const { inProgress: _done, ...rest } = orig;
      return rest;
    }
    // Rows of other sources or seasons, and stored rows the guard kept, come back unchanged.
    if (orig) return orig;
    return fromEntry(e, true);
  });
};

/**
 * Fresh rows of every source, by player slug (each source fetched once). Throws on any problem.
 * @param {SourcesConfig} cfg
 * @param {string} season
 * @param {string} today "YYYY-MM-DD"
 * @param {(msg: string) => void} log
 * @returns {Promise<{ name: string, owned: (e: ExternalEntry) => boolean, rows: Map<string, ExternalEntry[]> }[]>}
 */
export const fetchSources = async (cfg, season, today, log) => {
  const timeoutMs = cfg.timeoutMs ?? 15_000;
  /** @type {{ name: string, owned: (e: ExternalEntry) => boolean, rows: Map<string, ExternalEntry[]> }[]} */
  const out = [];
  if (cfg.hclany?.players.length) {
    const hc = { ...cfg.hclany, timeoutMs };
    const { league, byId } = parseSnapshot(await fetchSnapshot(hc));
    /** @type {Map<string, ExternalEntry[]>} */
    const rows = new Map();
    for (const p of hc.players) {
      const row = playerRow(hc, byId.get(p.gamestatsId), league, season);
      rows.set(p.slug, row ? [row] : []);
    }
    out.push({ name: "hclany", owned: isHclanyRow(hc), rows });
  }
  if (cfg.rhml?.players.length) {
    const rh = { ...cfg.rhml, timeoutMs };
    const byId = parsePlayers(await fetchPlayers(rh, rh.players.map((p) => p.rhmlId)), rh.site);
    /** @type {Map<string, ExternalEntry[]>} */
    const rows = new Map();
    for (const p of rh.players) {
      const api = byId.get(p.rhmlId);
      if (!api) { log(`rhml: ${p.slug} — player ${p.rhmlId} not in the response, rows kept`); continue; }
      const { rows: r, unknown } = playerRows(rh, api, season);
      for (const u of unknown) log(`rhml: note — ${p.slug} has ${season} games in an unmapped ${u}`);
      rows.set(p.slug, r);
    }
    out.push({ name: "rhml", owned: isRhmlRow(rh), rows });
  }
  if (cfg.phm?.players.length) {
    const ph = { ...cfg.phm, timeoutMs };
    const info = await fetch(`${ph.apiBase}/competitionInfo?competitionIds=${ph.competitionIds.join(",")}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) })
      .then((r) => { if (!r.ok) throw new Error(`phm competitionInfo: HTTP ${r.status}`); return r.json(); });
    const list = typeof info === "object" && info !== null && "Competitions" in info ? info.Competitions : undefined;
    if (!Array.isArray(list) || !list.length) throw new Error("phm: competitionInfo returned no competitions");
    /** @type {PhmPhase[]} */
    const phases = [];
    for (const c of /** @type {PhmApiCompetition[]} */ (list)) {
      const pinned = ph.currentSeasonId ? c.Seasons.find((s) => s.seasonId === ph.currentSeasonId) : null;
      const s = pinned ?? pickCurrentSeason(c.Seasons ?? [], today);
      if (!s) { log(`phm: no current season for ${c.name}`); continue; }
      if (phmSeasonLabel(s.name) !== season) { log(`phm: the current PHM season is ${phmSeasonLabel(s.name)}, not ${season}; skipped`); continue; }
      phases.push(...(await fetchSeasonPhases(ph, c, s)));
    }
    /** @type {Map<string, ExternalEntry[]>} */
    const rows = new Map();
    for (const p of ph.players) rows.set(p.slug, buildRows(ph, phases, new Set(p.phmPlayerIds)).filter((r) => r.season === season));
    out.push({ name: "phm", owned: (e) => isPhmRow(e, ph), rows });
  }
  return out;
};

/**
 * Applies the fresh rows of every source to `careers` (a new object). Returns it and the slugs changed.
 * @param {Record<string, Career>} careers
 * @param {Awaited<ReturnType<typeof fetchSources>>} sources
 * @param {string} season
 * @param {(msg: string) => void} log
 */
export const applySources = (careers, sources, season, log) => {
  /** @type {Record<string, Career>} */
  const next = structuredClone(careers);
  /** @type {Set<string>} */
  const changed = new Set();
  for (const src of sources) {
    for (const [slug, fresh] of src.rows) {
      const person = next[slug];
      if (!person) { log(`${src.name}: ${slug} has no entry in careers.json, skipped`); continue; }
      const rows = applySource(person.rows, season, fresh, src.owned, (msg) => log(`${src.name}: ${slug} — ${msg}`));
      if (JSON.stringify(rows) === JSON.stringify(person.rows)) continue;
      person.rows = rows;
      changed.add(slug);
      log(`${src.name}: ${slug} — ${fresh.map((r) => `${r.season} ${r.club} ${r.gp} GP ${r.g ?? "-"}+${r.a ?? "-"}`).join("; ") || "no games yet"}`);
    }
  }
  return { careers: next, changed: [...changed] };
};

/**
 * The whole run. `root` is the repository (a temporary copy in the tests).
 * @param {{ root?: string, argv?: string[], now?: Date, log?: (msg: string) => void, warn?: (msg: string) => void }} [opts]
 * @returns {Promise<{ written: boolean, changed: string[] }>}
 */
export const run = async ({ root = ROOT, argv = process.argv.slice(2), now = new Date(), log = console.log, warn = console.warn } = {}) => {
  const CONFIG = join(root, "data/players/careers-sources.json");
  const CAREERS = join(root, "data/players/careers.json");
  const STATE = join(root, "data/players/careers-state.json");
  const args = new Set(argv);
  const cfg = readJson(CONFIG, /** @type {SourcesConfig | null} */ (null));
  if (!cfg) { warn("careers: data/players/careers-sources.json missing, nothing to do"); return { written: false, changed: [] }; }
  /** @type {{ lastSuccess?: string }} */
  const state = readJson(STATE, {});
  const hours = cfg.minIntervalHours ?? 20;
  if (!args.has("--force") && state.lastSuccess && now.getTime() - Date.parse(state.lastSuccess) < hours * 3_600_000) {
    log(`careers: last successful run ${state.lastSuccess} is less than ${hours} h ago, skipping (use --force)`);
    return { written: false, changed: [] };
  }
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(now);
  const season = cfg.currentSeason ?? seasonOfDate(today);
  /** @type {Awaited<ReturnType<typeof fetchSources>>} */
  let sources;
  try {
    sources = await fetchSources(cfg, season, today, log);
  } catch (e) {
    warn(`careers: warning — update skipped, nothing written: ${errorMessage(e)}`);
    return { written: false, changed: [] };
  }
  /** @type {Record<string, Career>} */
  const careers = readJson(CAREERS, {});
  const { careers: next, changed } = applySources(careers, sources, season, (msg) => log(`careers: ${msg}`));
  if (args.has("--dry-run")) { log(`careers: dry run, ${changed.length} player(s) would change (${season})`); return { written: false, changed }; }
  if (changed.length) { writeJson(CAREERS, next); log(`careers: updated ${changed.length} player(s) in data/players/careers.json (${season})`); }
  else log(`careers: no changes (${season})`);
  writeJson(STATE, { lastSuccess: now.toISOString(), season, playersChanged: changed.length });
  return { written: changed.length > 0, changed };
};

if (isMain(import.meta.url)) {
  process.on("unhandledRejection", (e) => { console.warn(`careers: warning — ${errorMessage(e)}`); process.exit(0); });
  run().catch((e) => { console.warn(`careers: warning — update skipped: ${errorMessage(e)}`); process.exitCode = 0; });
}
