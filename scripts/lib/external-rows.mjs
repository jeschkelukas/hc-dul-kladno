// @ts-check
// Shared rules of the daily careers refresh (scripts/careers/), taken over from hc-lany-web: how the
// fresh rows of the current season replace the rows a source owns, and the guard that numbers within
// a season never go down. Rows here use hc-lany-web's shape ({ season, club, league, …, sources });
// scripts/careers/update.mjs converts data/players/careers.json to it and back. Plain Node, no
// dependencies: the careers workflow runs the updater without `npm ci`.

/**
 * A career row (rows from other sources carry more or fewer fields).
 * @typedef {{ season?: string, club?: string, league?: unknown, sources?: string[], honours?: unknown } & Record<string, unknown>} ExternalEntry
 */

/** Counts that only grow during a season; a lower value is a glitch of the source, not a correction to take over. */
export const GUARDED = /** @type {const} */ (["gp", "g", "a", "pts"]);

/**
 * The hockey season of a Prague date: "2026-12-12" → "2026/27", "2027-03-01" → "2026/27". A season
 * starts in July, so the spring play-offs still belong to the season that began the autumn before.
 * @param {string} isoDate "YYYY-MM-DD"
 */
export const seasonOfDate = (isoDate) => {
  const year = Number(isoDate.slice(0, 4));
  const start = Number(isoDate.slice(5, 7)) >= 7 ? year : year - 1;
  return `${start}/${String(start + 1).slice(-2)}`;
};

/** @param {ExternalEntry} e */
const rowKey = (e) => `${e.club}|${String(e.league)}|${e.g === null ? "goalie" : "skater"}`;

/**
 * The guarded counts that are lower in `next` than in `prev` (or missing there).
 * @param {ExternalEntry} prev
 * @param {ExternalEntry} next
 * @returns {string[]}
 */
export const decreased = (prev, next) => {
  /** @type {string[]} */
  const down = [];
  for (const k of GUARDED) {
    const before = prev[k];
    const after = next[k];
    if (typeof before === "number" && (typeof after !== "number" || after < before)) down.push(k);
  }
  return down;
};

/**
 * Never let a season go backwards: a fresh row whose games, goals, assists or points are lower than
 * the stored row of the same club and league is replaced by the stored row, and a stored row the
 * source no longer lists is kept. `kept` explains every such decision for the log.
 * @template {ExternalEntry} R
 * @param {ExternalEntry[]} stored rows of the season the updater owns now
 * @param {R[]} fresh rows of the season just read from the source
 * @returns {{ rows: (R | ExternalEntry)[], kept: string[] }}
 */
export const guardSeasonRows = (stored, fresh) => {
  /** @type {string[]} */
  const kept = [];
  /** @type {(R | ExternalEntry)[]} */
  const rows = fresh.map((r) => {
    const prev = stored.find((o) => rowKey(o) === rowKey(r));
    const down = prev ? decreased(prev, r) : [];
    if (!prev || !down.length) return r;
    kept.push(`${r.club} (${String(r.league)}): ${down.join(", ")} would go down, previous values kept`);
    return prev;
  });
  for (const o of stored) {
    if (fresh.some((r) => rowKey(r) === rowKey(o))) continue;
    kept.push(`${o.club} (${String(o.league)}): no longer listed by the source, previous row kept`);
    rows.push(o);
  }
  return { rows, kept };
};

/**
 * Replaces the rows of `season` that `isOwned` claims with `rows` (honours of a row with the same club
 * and league are carried over). Returns a new array; when `rows` is empty the entries are returned
 * unchanged. The new rows go where the old ones were, otherwise after the last row of the same or an
 * earlier season.
 * @param {ExternalEntry[]} entries
 * @param {string} season
 * @param {ExternalEntry[]} rows
 * @param {(e: ExternalEntry) => boolean} isOwned
 * @returns {ExternalEntry[]}
 */
export const mergeOwnedSeasonRows = (entries, season, rows, isOwned) => {
  if (!rows.length) return entries;
  const owned = (/** @type {ExternalEntry} */ e) => e.season === season && isOwned(e);
  const old = entries.filter(owned);
  const withHonours = rows.map((r) => {
    if (r.honours) return r;
    const prev = old.find((e) => e.club === r.club && e.league === r.league);
    return prev?.honours ? { ...r, honours: prev.honours } : r;
  });
  const firstOld = entries.findIndex(owned);
  const rest = entries.filter((e) => !owned(e));
  let at = firstOld >= 0 ? firstOld : rest.findIndex((e) => String(e.season) > season);
  if (at < 0) at = rest.length;
  return [...rest.slice(0, at), ...withHonours, ...rest.slice(at)];
};

/**
 * The person's source list with every source of its rows added (order kept, no duplicates).
 * @param {string[]} sources
 * @param {ExternalEntry[]} entries
 */
export const withRowSources = (sources, entries) => {
  const all = [...sources];
  for (const e of entries) for (const u of e.sources ?? []) if (!all.includes(u)) all.push(u);
  return all;
};
