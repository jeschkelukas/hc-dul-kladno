// @ts-check
// RHML (Regionální hokejová mělnická liga, amateur league around Mělník and Neratovice): the season
// rows of a player from the public SportsPress REST API of rhml.cz (no login, no key). Taken over from
// hc-lany-web scripts/rhml/update.mjs (the same API, the same checks); the run lives in update.mjs.

/** @import { ExternalEntry } from "../lib/external-rows.mjs" */

/**
 * The RHML part of data/players/careers-sources.json.
 * @typedef {object} RhmlConfig
 * @property {string} site "https://rhml.cz" – player links must start with it
 * @property {string} apiBase
 * @property {Record<string, string>} leagues SportsPress league id → league name of the row
 * @property {number} [timeoutMs]
 * @property {{ slug: string, name: string, rhmlId: number }[]} players
 */

/**
 * One season line of a SportsPress player's statistics (numbers come as numbers or digit strings).
 * @typedef {{ name?: unknown, team?: unknown, gp?: unknown, g?: unknown, a?: unknown, p?: unknown, pim?: unknown, ga?: unknown, sv?: unknown } & Record<string, unknown>} RhmlStatLine
 */

/**
 * A player as the API returns it, after the shape check of parsePlayers().
 * @typedef {object} RhmlApiPlayer
 * @property {number} id
 * @property {string} link
 * @property {Record<string, Record<string, RhmlStatLine>>} statistics league id → season id → line
 */

/**
 * A row written from RHML.
 * @typedef {object} RhmlRow
 * @property {string} season "2026/27"
 * @property {string} club
 * @property {string} league
 * @property {number} gp
 * @property {number} g
 * @property {number} a
 * @property {number} pts
 * @property {number} pim
 * @property {number | null} gaa
 * @property {number | null} svp
 * @property {string[]} sources
 */

const UA = "hc-dul-kladno careers update (+https://hcdulkladno.cz)";
/** @param {number} n */
const round2 = (n) => Math.round(n * 100) / 100;

/** @type {Record<string, string>} */
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—" };

/**
 * Plain text of an HTML fragment: tags dropped, entities decoded, spaces collapsed.
 * `<a href="https://rhml.cz/team/ab-neratovice/">AB Neratovice</a>` → "AB Neratovice"
 * @param {unknown} html
 */
export const htmlText = (html) =>
  String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
      if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? m;
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    })
    .replace(/\s+/g, " ")
    .trim();

/**
 * A count from the API (16 or "16"); anything else is a sign the API changed and throws.
 * @param {unknown} v
 * @param {string} what
 */
export const count = (v, what) => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < 0) throw new Error(`rhml: ${what} is not a count: ${JSON.stringify(v)}`);
  return n;
};

/**
 * "2026/2027" → "2026/27"; null for anything that is not a season (the "Celkem" total, the header line).
 * @param {unknown} name
 */
export const seasonLabel = (name) => {
  const m = /^(\d{4})\s*[/-]\s*(\d{2}|\d{4})$/.exec(String(name ?? "").trim());
  if (!m) return null;
  const start = Number(m[1]);
  const end = m[2] ?? "";
  if (Number(end.slice(-2)) !== (start + 1) % 100) return null;
  return `${start}/${end.slice(-2)}`;
};

/**
 * Checks the shape of the /players response and returns the players by id. Throws when the response
 * is not a list of players with an id, a link on `site` and a statistics object.
 * @param {unknown} json
 * @param {string} site
 * @returns {Map<number, RhmlApiPlayer>}
 */
export const parsePlayers = (json, site) => {
  if (!Array.isArray(json)) throw new Error("rhml: players response is not a list");
  /** @type {Map<number, RhmlApiPlayer>} */
  const byId = new Map();
  for (const p of json) {
    if (typeof p !== "object" || p === null) throw new Error("rhml: player entry is not an object");
    const { id, link, statistics } = /** @type {{ id?: unknown, link?: unknown, statistics?: unknown }} */ (p);
    if (typeof id !== "number" || typeof link !== "string" || !link.startsWith(`${site}/player/`)) throw new Error(`rhml: unexpected player entry ${JSON.stringify({ id, link })}`);
    // A player without any game yet comes with an empty list instead of an object.
    const stats = Array.isArray(statistics) && statistics.length === 0 ? {} : statistics;
    if (typeof stats !== "object" || stats === null || Array.isArray(stats)) throw new Error(`rhml: player ${id} has no statistics object`);
    byId.set(id, { id, link, statistics: /** @type {Record<string, Record<string, RhmlStatLine>>} */ (stats) });
  }
  return byId;
};

/**
 * Rows of one player in one season: one row per league and club with at least one game.
 * Lines of leagues the config does not name are returned in `unknown` (for a warning), not as rows.
 * @param {RhmlConfig} cfg
 * @param {RhmlApiPlayer} player
 * @param {string} season "2026/27"
 * @returns {{ rows: RhmlRow[], unknown: string[] }}
 */
export const playerRows = (cfg, player, season) => {
  /** @type {RhmlRow[]} */
  const rows = [];
  /** @type {string[]} */
  const unknown = [];
  for (const [leagueId, lines] of Object.entries(player.statistics)) {
    if (typeof lines !== "object" || lines === null) continue;
    for (const line of Object.values(lines)) {
      if (typeof line !== "object" || line === null || seasonLabel(line.name) !== season) continue;
      const what = `player ${player.id} ${season}`;
      const gp = count(line.gp, `${what} gp`);
      if (gp === 0) continue;
      const league = cfg.leagues[leagueId];
      if (!league) { unknown.push(`league ${leagueId}: ${gp} GP`); continue; }
      const club = htmlText(line.team);
      if (!club || club === "-") throw new Error(`rhml: ${what} has no team`);
      const g = count(line.g, `${what} g`);
      const a = count(line.a, `${what} a`);
      const pts = line.p == null ? g + a : count(line.p, `${what} p`);
      const ga = line.ga == null ? 0 : count(line.ga, `${what} ga`);
      const sv = line.sv == null ? 0 : count(line.sv, `${what} sv`);
      const goalie = ga + sv > 0;
      rows.push({
        season, club, league, gp, g, a, pts, pim: count(line.pim ?? 0, `${what} pim`),
        gaa: goalie ? round2(ga / gp) : null,
        svp: goalie ? round2((sv / (sv + ga)) * 100) : null,
        sources: [player.link],
      });
    }
  }
  return { rows: rows.sort((x, y) => x.league.localeCompare(y.league) || x.club.localeCompare(y.club)), unknown };
};

/**
 * Rows this script owns: rows of a configured RHML league sourced from an RHML player page. Rows counted
 * by hand from game reports (https://rhml.cz/event/…) are left alone.
 * @param {RhmlConfig} cfg
 * @returns {(e: ExternalEntry) => boolean}
 */
export const isRhmlRow = (cfg) => {
  const leagues = new Set(Object.values(cfg.leagues));
  return (e) => typeof e.league === "string" && leagues.has(e.league) && (e.sources ?? []).some((u) => u.startsWith(`${cfg.site}/player/`));
};

/**
 * All mapped players in one request. The `_fields` filter is not used on purpose: together with
 * `statistics` it makes this WordPress answer with an error page.
 * @param {RhmlConfig} cfg
 * @param {number[]} ids
 * @returns {Promise<unknown>}
 */
export const fetchPlayers = async (cfg, ids) => {
  const url = `${cfg.apiBase}/players?include=${ids.join(",")}&per_page=100`;
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(cfg.timeoutMs ?? 15_000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};
