// @ts-check
// HC Lány (BNB Cup): the current-season numbers of former Důl players who play there, from the public
// snapshot of hclany.cz (/data/snapshot.json – the GameStats data that site is built from). Players
// are matched by their GameStats id, never by name.

/** @import { ExternalEntry } from "../lib/external-rows.mjs" */

/**
 * The HC Lány part of data/players/careers-sources.json.
 * @typedef {object} HclanyConfig
 * @property {string} snapshotUrl
 * @property {string} team "HC Lány"
 * @property {string} statsPage the hclany.cz statistics page, listed as the second source of a row
 * @property {number} [timeoutMs]
 * @property {{ slug: string, gamestatsId: string }[]} players
 */

/** @typedef {{ id: string, url: string, gp: number, g: number, a: number, pts: number, pim?: number }} SnapshotPlayer */

const UA = "hc-dul-kladno careers update (+https://hcdulkladno.cz)";

/** @param {unknown} v @param {string} what */
const count = (v, what) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new Error(`hclany: ${what} is not a count: ${JSON.stringify(v)}`);
  return v;
};

/**
 * "BNB Cup 2. liga" from the snapshot's league ("2. liga 2026/27" or already "BNB Cup 2. liga"):
 * the season suffix dropped and the competition named, as the rows in careers.json have it.
 * @param {unknown} league
 */
export const leagueLabel = (league) => {
  const base = String(league ?? "").replace(/\s+\d{4}\/\d{2}$/, "").trim();
  if (!base) throw new Error("hclany: snapshot has no league");
  return /^BNB Cup/i.test(base) ? base : `BNB Cup ${base}`;
};

/**
 * Checks the snapshot's shape and returns the league and the scorers by GameStats id. Throws on any
 * unexpected shape, so a changed format never writes half-parsed numbers.
 * @param {unknown} json
 * @returns {{ league: string, byId: Map<string, SnapshotPlayer> }}
 */
export const parseSnapshot = (json) => {
  if (typeof json !== "object" || json === null) throw new Error("hclany: snapshot is not an object");
  const scoring = /** @type {{ scoring?: unknown }} */ (json).scoring;
  if (typeof scoring !== "object" || scoring === null) throw new Error("hclany: snapshot has no scoring");
  const { league, players } = /** @type {{ league?: unknown, players?: unknown }} */ (scoring);
  if (!Array.isArray(players)) throw new Error("hclany: scoring.players is not a list");
  /** @type {Map<string, SnapshotPlayer>} */
  const byId = new Map();
  for (const p of players) {
    if (typeof p !== "object" || p === null) throw new Error("hclany: a scorer is not an object");
    const { id, url, gp, g, a, pts, pim } = /** @type {Record<string, unknown>} */ (p);
    if (typeof id !== "string" || typeof url !== "string" || !url.startsWith("https://")) throw new Error(`hclany: unexpected scorer ${JSON.stringify({ id, url })}`);
    byId.set(id, { id, url, gp: count(gp, `${id} gp`), g: count(g, `${id} g`), a: count(a, `${id} a`), pts: count(pts, `${id} pts`), ...(pim == null ? {} : { pim: count(pim, `${id} pim`) }) });
  }
  return { league: leagueLabel(league ?? /** @type {{ league?: unknown }} */ (json).league), byId };
};

/**
 * The season row of one player, or null when he has no game yet.
 * @param {HclanyConfig} cfg
 * @param {SnapshotPlayer | undefined} p
 * @param {string} league
 * @param {string} season
 * @returns {ExternalEntry | null}
 */
export const playerRow = (cfg, p, league, season) => {
  if (!p || p.gp === 0) return null;
  return { season, club: cfg.team, league, gp: p.gp, g: p.g, a: p.a, pts: p.pts, ...(p.pim == null ? {} : { pim: p.pim }), sources: [p.url, cfg.statsPage] };
};

/**
 * Rows this source owns: the team's rows sourced from a GameStats player page.
 * @param {HclanyConfig} cfg
 * @returns {(e: ExternalEntry) => boolean}
 */
export const isHclanyRow = (cfg) => (e) => e.club === cfg.team && (e.sources ?? []).some((u) => /gamestats\.cz\/.+\/players\//.test(u));

/** @param {HclanyConfig} cfg @returns {Promise<unknown>} */
export const fetchSnapshot = async (cfg) => {
  const r = await fetch(cfg.snapshotUrl, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(cfg.timeoutMs ?? 15_000) });
  if (!r.ok) throw new Error(`${cfg.snapshotUrl}: HTTP ${r.status}`);
  return r.json();
};
