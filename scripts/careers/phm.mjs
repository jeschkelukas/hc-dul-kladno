// @ts-check
// PHM Cup (Prague amateur league): a player's season rows from the public HMS/Wootera API behind the
// phmcup.cz embeds. Taken over from hc-lany-web scripts/phm/update.mjs (the same API, the same rules);
// the run lives in update.mjs.
import { mergeOwnedSeasonRows } from "../lib/external-rows.mjs";

/** @import { ExternalEntry } from "../lib/external-rows.mjs" */

/**
 * The PHM part of data/players/careers-sources.json.
 * @typedef {object} PhmConfig
 * @property {string} apiBase
 * @property {string} embedBase
 * @property {string} [competitionName]
 * @property {PhmId[]} competitionIds
 * @property {PhmId | null} [currentSeasonId] pins a season instead of picking the current one
 * @property {number} [timeoutMs]
 * @property {{ slug: string, name: string, phmPlayerIds: PhmId[] }[]} players
 */

const UA = "hc-dul-kladno careers update (+https://hcdulkladno.cz)";
/** @param {number} n */
const round2 = (n) => Math.round(n * 100) / 100;

/** @typedef {string | number} PhmId GUIDs as the API returns them */

/**
 * One line of the playersStats / goaliesStats API (skaters fill GP G A P PIM, goalies GP GA Svs PIM).
 * @typedef {object} PhmStatLine
 * @property {PhmId} PlayerId
 * @property {PhmId} TeamId
 * @property {string} Team
 * @property {string} [FirstName]
 * @property {string} [LastName]
 * @property {number} [GP]
 * @property {number} [G]
 * @property {number} [A]
 * @property {number} [P]
 * @property {number | string} [PIM]
 * @property {number} [GA]
 * @property {number} [Svs]
 */

/** @typedef {{ phaseId: PhmId, name: string }} PhmApiPhase */
/** @typedef {{ groupId: PhmId, name: string, Phases?: PhmApiPhase[] }} PhmApiGroup */
/** @typedef {{ seasonId: PhmId, name: string, startDate?: string, endDate?: string, Groups?: PhmApiGroup[] }} PhmApiSeason */
/** @typedef {{ competitionId: PhmId, name: string, Seasons: PhmApiSeason[] }} PhmApiCompetition */

/**
 * Stats of one phase of one season.
 * @typedef {object} PhmPhase
 * @property {PhmId} competitionId
 * @property {string} competitionName
 * @property {PhmId} seasonId
 * @property {string} seasonName
 * @property {PhmId} groupId
 * @property {string} groupName
 * @property {PhmId} phaseId
 * @property {string} phaseName
 * @property {PhmStatLine[]} players
 * @property {PhmStatLine[]} goalies
 */

/**
 * A row written from the PHM stats tables.
 * @typedef {object} PhmRow
 * @property {string} season "2026/27"
 * @property {string} club
 * @property {string} league
 * @property {number} gp
 * @property {number | null} g
 * @property {number | null} a
 * @property {number | null} pts
 * @property {number} pim
 * @property {number | null} gaa
 * @property {number | null} svp
 * @property {string[]} sources
 */


/** @param {string | null | undefined} s */
export const norm = (s) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * "2026-2027" → "2026/27"
 * @param {unknown} name
 */
export const seasonLabel = (name) => {
  const m = /^(\d{4})\s*[-/]\s*(\d{2,4})$/.exec(String(name).trim());
  return m ? `${m[1]}/${(m[2] ?? "").slice(-2)}` : String(name);
};

/**
 * "SUPER divize 22-23" → "Super", "HOBBY FIRE" → "Hobby Fire", "Top divize 21-22" → "Top".
 * @param {unknown} groupName
 */
export const divisionLabel = (groupName) => {
  const base = String(groupName).replace(/\s+\d{2}-\d{2}$/, "").replace(/\s*divize\s*/i, " ").trim();
  return base.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toUpperCase()).replace(/\bPhm\b/g, "PHM");
};

/**
 * Phase → stage: "regular" | "playoff" | other phase label (e.g. "Pohár naděje").
 * @param {string} phaseName
 */
export const phaseStage = (phaseName) => {
  const n = norm(phaseName);
  if (/zakladni/.test(n)) return "regular";
  if (/play ?-?off|predkolo/.test(n)) return "playoff";
  const label = String(phaseName).replace(/\s+\d{2}-\d{2}$/, "").replace(/\s+\d{4}$/, "").trim();
  return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();
};

/** @param {string} competitionName @param {string} groupName @param {string} stage */
export const leagueName = (competitionName, groupName, stage) => {
  const div = divisionLabel(groupName);
  const base = norm(div) === "ostatni" ? `${competitionName} – ostatní zápasy` : `${competitionName} – ${div} divize`;
  if (stage === "regular") return base;
  if (stage === "playoff") return `${base} – play-off`;
  return `${base} – ${stage}`;
};

/** @param {string} stage */
const STAGE_ORDER = (stage) => (stage === "regular" ? 0 : stage === "playoff" ? 1 : 2);

/**
 * @param {{ embedBase: string }} cfg
 * @param {"players_stats" | "goalies_stats"} kind
 * @param {PhmId} competitionId
 * @param {PhmId} seasonId
 * @param {PhmId} groupId
 * @param {PhmId} phaseId
 */
export const embedUrl = (cfg, kind, competitionId, seasonId, groupId, phaseId) =>
  `${cfg.embedBase}/${kind}?lang=cs&competitionIds=${competitionId}&seasonId=${seasonId}&groupId=${groupId}&phaseId=${phaseId}`;

/** @typedef {{ gp: number, g: number, a: number, pts: number, pim: number }} SkaterTotals */
/** @typedef {{ gp: number, ga: number, svs: number, pim: number }} GoalieTotals */

/**
 * Builds career rows from per-phase stats.
 * phases: [{ competitionId, competitionName, seasonId, seasonName, groupId, groupName, phaseId, phaseName, players: [...], goalies: [...] }]
 * ids: Set of PHM PlayerIds of one player. Returns rows sorted by stage.
 * @param {{ embedBase: string }} cfg
 * @param {PhmPhase[]} phases
 * @param {Set<PhmId>} ids
 * @returns {PhmRow[]}
 */
export const buildRows = (cfg, phases, ids) => {
  /** @type {Map<string, { season: string, club: string, league: string, stage: string, skater: SkaterTotals | null, goalie: GoalieTotals | null, sources: string[] }>} */
  const acc = new Map();
  for (const ph of phases) {
    const stage = phaseStage(ph.phaseName);
    /** @type {["P" | "G", PhmStatLine[] | undefined][]} */
    const tables = [["P", ph.players], ["G", ph.goalies]];
    for (const [kind, list] of tables) {
      for (const p of list ?? []) {
        if (!ids.has(p.PlayerId)) continue;
        const key = `${p.TeamId}|${ph.groupId}|${stage}`;
        const r = acc.get(key) ?? {
          season: seasonLabel(ph.seasonName), club: String(p.Team).trim(), league: leagueName(ph.competitionName, ph.groupName, stage), stage,
          skater: null, goalie: null, sources: [],
        };
        if (kind === "P") {
          const s = (r.skater ??= { gp: 0, g: 0, a: 0, pts: 0, pim: 0 });
          s.gp += p.GP ?? 0; s.g += p.G ?? 0; s.a += p.A ?? 0; s.pts += p.P ?? 0; s.pim += Number(p.PIM ?? 0);
        } else {
          const s = (r.goalie ??= { gp: 0, ga: 0, svs: 0, pim: 0 });
          s.gp += p.GP ?? 0; s.ga += p.GA ?? 0; s.svs += p.Svs ?? 0; s.pim += Number(p.PIM ?? 0);
        }
        const url = embedUrl(cfg, kind === "P" ? "players_stats" : "goalies_stats", ph.competitionId, ph.seasonId, ph.groupId, ph.phaseId);
        if (!r.sources.includes(url)) r.sources.push(url);
        acc.set(key, r);
      }
    }
  }
  return [...acc.values()]
    .sort((x, y) => STAGE_ORDER(x.stage) - STAGE_ORDER(y.stage) || x.league.localeCompare(y.league) || x.club.localeCompare(y.club))
    .flatMap((r) => {
      const gk = r.goalie && r.goalie.gp > 0 ? r.goalie : null;
      const sk = r.skater && r.skater.gp > 0 ? r.skater : null;
      /** @param {GoalieTotals} g */
      const goalieFields = (g) => ({
        gaa: round2(g.ga / g.gp),
        svp: g.svs + g.ga > 0 ? round2((g.svs / (g.svs + g.ga)) * 100) : null,
      });
      const base = { season: r.season, club: r.club, league: r.league };
      /** @param {SkaterTotals} s @param {GoalieTotals | null} g @returns {PhmRow} */
      const skaterRow = (s, g) => ({ ...base, gp: s.gp, g: s.g, a: s.a, pts: s.pts, pim: round2(s.pim), ...(g ? goalieFields(g) : { gaa: null, svp: null }), sources: r.sources });
      /** @param {GoalieTotals} g @returns {PhmRow} */
      const goalieRow = (g) => ({ ...base, gp: g.gp, g: null, a: null, pts: null, pim: round2(g.pim), ...goalieFields(g), sources: r.sources.filter((u) => u.includes("/goalies_stats")) });
      // PHM lists a goalie in the skater table too (same games) → one row. Different game counts mean
      // separate records/appearances (e.g. a skater who once stood in goal) → two rows.
      if (sk && gk) return sk.gp === gk.gp ? [skaterRow(sk, gk)] : [{ ...skaterRow(sk, null), sources: r.sources.filter((u) => u.includes("/players_stats")) }, goalieRow(gk)];
      if (sk) return [skaterRow(sk, null)];
      if (gk) return [goalieRow(gk)];
      return [];
    });
};

// Rows this script owns: PHM rows sourced from the stats tables. Rows counted by hand from game reports
// (sources point to /embed/games or /embed/game) are left alone.
/** @param {ExternalEntry} e @param {{ competitionName?: string }} cfg */
export const isPhmRow = (e, cfg) =>
  typeof e.league === "string" && e.league.startsWith(cfg.competitionName ?? "PHM Cup") &&
  (e.sources ?? []).some((u) => /\/embed\/(players|goalies)_stats\?/.test(u)) &&
  !(e.sources ?? []).some((u) => /\/embed\/games?\?/.test(u));

/**
 * Replaces the PHM rows of `season` in `entries` with `rows` (honours of a row with the same club and
 * league are carried over). Returns a new array; when `rows` is empty the entries are returned unchanged.
 * @param {{ competitionName?: string }} cfg
 * @param {ExternalEntry[]} entries
 * @param {string} season
 * @param {PhmRow[]} rows
 * @returns {ExternalEntry[]}
 */
export const mergeSeasonRows = (cfg, entries, season, rows) => mergeOwnedSeasonRows(entries, season, rows, (e) => isPhmRow(e, cfg));

/**
 * The parsed JSON body; its shape is checked by the caller.
 * @param {{ apiBase: string, timeoutMs?: number }} cfg
 * @param {string} path
 * @returns {Promise<unknown>}
 */
const fetchJson = async (cfg, path) => {
  const r = await fetch(`${cfg.apiBase}${path}`, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(cfg.timeoutMs ?? 15_000) });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
};

/**
 * The season running today (startDate ≤ today ≤ endDate), else the latest season that has started.
 * @template {{ startDate?: string, endDate?: string }} S
 * @param {S[]} seasons
 * @param {string} today "YYYY-MM-DD"
 * @returns {S | null}
 */
export const pickCurrentSeason = (seasons, today) => {
  const started = seasons.filter((s) => s.startDate && s.startDate <= today).sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));
  return started.find((s) => !s.endDate || today <= s.endDate) ?? started[0] ?? null;
};

/**
 * Per-phase stats of one season of one competition (two requests per phase).
 * @param {PhmConfig} cfg
 * @param {PhmApiCompetition} competition
 * @param {PhmApiSeason} season
 * @returns {Promise<PhmPhase[]>}
 */
export const fetchSeasonPhases = async (cfg, competition, season) => {
  /** @type {PhmPhase[]} */
  const phases = [];
  for (const g of season.Groups ?? []) {
    for (const p of g.Phases ?? []) {
      const [players, goalies] = await Promise.all([
        fetchJson(cfg, `/playersStats?phaseId=${p.phaseId}`),
        fetchJson(cfg, `/goaliesStats?phaseId=${p.phaseId}`),
      ]);
      if (!Array.isArray(players) || !Array.isArray(goalies)) throw new Error(`unexpected stats payload for phase ${p.phaseId}`);
      phases.push({
        competitionId: competition.competitionId, competitionName: cfg.competitionName ?? competition.name,
        seasonId: season.seasonId, seasonName: season.name, groupId: g.groupId, groupName: g.name,
        phaseId: p.phaseId, phaseName: p.name, players, goalies,
      });
    }
  }
  return phases;
};
