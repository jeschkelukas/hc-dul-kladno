// @ts-check
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { leagueLabel, parseSnapshot, playerRow, isHclanyRow } from "./hclany.mjs";
import { applySource, applySources, fetchSources, fromEntry, run, toEntry } from "./update.mjs";
import { parsePlayers, playerRows, isRhmlRow } from "./rhml.mjs";
import { buildRows, divisionLabel, isPhmRow, leagueName, phaseStage, pickCurrentSeason, seasonLabel } from "./phm.mjs";

const HC = { snapshotUrl: "https://hclany.test/data/snapshot.json", team: "HC Lány", statsPage: "https://hclany.cz/statistiky/", players: [{ slug: "lukas-jeschke", gamestatsId: "abc" }] };
const GS = "https://mini.gamestats.cz/i/bnb-cup/players/abc";
const snapshot = (gp = 5, g = 3, a = 12) => ({ league: "2. liga 2026/27", scoring: { league: "2. liga 2026/27", players: [{ id: "abc", url: GS, name: "Jeschke Lukáš", gp, g, a, pts: g + a }] } });
/** @returns {import("./update.mjs").CareerRow} */
const lanyRow = (over = {}) => ({ season: "2026/27", team: "HC Lány", league: "BNB Cup 2. liga", gp: 4, g: 2, a: 12, pts: 14, pim: 0, source: GS, sources: [GS, "https://hclany.cz/statistiky/"], inProgress: true, ...over });
const oldRow = { season: "2025/26", team: "HC Lány", league: "BNB Cup 2. liga", gp: 8, g: 7, a: 5, pts: 12, pim: 2, source: "https://hclany.cz/sezony/2025-26/" };

describe("HC Lány snapshot", () => {
  it("names the league like the rows in careers.json", () => {
    expect(leagueLabel("2. liga 2026/27")).toBe("BNB Cup 2. liga");
    expect(leagueLabel("BNB Cup 2. liga")).toBe("BNB Cup 2. liga");
    expect(() => leagueLabel("")).toThrow(/no league/);
  });

  it("reads scorers by GameStats id and rejects a changed shape", () => {
    const { league, byId } = parseSnapshot(snapshot());
    expect(league).toBe("BNB Cup 2. liga");
    expect(byId.get("abc")).toMatchObject({ gp: 5, g: 3, a: 12, pts: 15 });
    expect(() => parseSnapshot(null)).toThrow(/not an object/);
    expect(() => parseSnapshot({})).toThrow(/no scoring/);
    expect(() => parseSnapshot({ scoring: { players: {} } })).toThrow(/not a list/);
    expect(() => parseSnapshot({ scoring: { players: [1] } })).toThrow(/not an object/);
    expect(() => parseSnapshot({ scoring: { players: [{ id: "x" }] } })).toThrow(/unexpected scorer/);
    expect(() => parseSnapshot({ scoring: { league: "2. liga", players: [{ id: "x", url: GS, gp: "5", g: 0, a: 0, pts: 0 }] } })).toThrow(/not a count/);
  });

  it("builds a row only after the first game", () => {
    const { byId } = parseSnapshot(snapshot());
    expect(playerRow(HC, byId.get("abc"), "BNB Cup 2. liga", "2026/27")).toEqual({ season: "2026/27", club: "HC Lány", league: "BNB Cup 2. liga", gp: 5, g: 3, a: 12, pts: 15, sources: [GS, HC.statsPage] });
    expect(playerRow(HC, undefined, "x", "2026/27")).toBeNull();
    expect(playerRow(HC, { id: "x", url: GS, gp: 0, g: 0, a: 0, pts: 0 }, "x", "2026/27")).toBeNull();
    expect(isHclanyRow(HC)({ club: "HC Lány", sources: [GS] })).toBe(true);
    expect(isHclanyRow(HC)({ club: "HC Lány", sources: ["https://hclany.cz/sezony/2025-26/"] })).toBe(false);
  });
});

describe("row conversion", () => {
  it("round-trips a careers row through the shared shape", () => {
    const e = toEntry(lanyRow(), 0);
    expect(e).toMatchObject({ club: "HC Lány", sources: [GS, "https://hclany.cz/statistiky/"], gaa: null, _orig: 0 });
    expect(fromEntry(e, true)).toEqual(lanyRow());
    expect(fromEntry({ season: "2026/27", club: "X", league: "L", gp: 3, g: null, a: null, pts: null, pim: 0, gaa: 2.5, svp: 91, sources: ["u"] }, false))
      .toEqual({ season: "2026/27", team: "X", league: "L", gp: 3, g: null, a: null, pts: null, pim: 0, goalie: { gaa: 2.5, svp: 91 }, source: "u" });
  });
});

describe("applySource", () => {
  const owned = isHclanyRow(HC);
  const fresh = (gp = 5, g = 3, a = 12) => [{ season: "2026/27", club: "HC Lány", league: "BNB Cup 2. liga", gp, g, a, pts: g + a, sources: [GS, HC.statsPage] }];

  it("rewrites the current season's row and keeps the rest exactly", () => {
    const log = vi.fn();
    const rows = applySource([lanyRow(), oldRow], "2026/27", fresh(), owned, log);
    expect(rows[0]).toEqual(lanyRow({ gp: 5, g: 3, pts: 15 }));
    expect(rows[1]).toBe(oldRow);
    expect(log).not.toHaveBeenCalled();
  });

  it("never lets numbers go down and keeps a row the source dropped", () => {
    const log = vi.fn();
    expect(applySource([lanyRow()], "2026/27", fresh(3, 1, 1), owned, log)).toEqual([lanyRow()]);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/would go down/));
    expect(applySource([lanyRow()], "2026/27", [], owned, log)).toEqual([lanyRow()]);
  });

  it("adds a new season's row and clears the in-progress flag of the season before", () => {
    const rows = applySource([lanyRow({ season: "2025/26" })], "2026/27", fresh(), owned, () => {});
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.season === "2026/27")).toMatchObject({ gp: 5, inProgress: true, pim: null });
    expect(rows.find((r) => r.season === "2025/26")).not.toHaveProperty("inProgress");
  });
});

describe("RHML and PHM rows", () => {
  it("reads a SportsPress player into a season row", () => {
    const cfg = { site: "https://rhml.cz", apiBase: "https://rhml.cz/wp-json/sportspress/v2", leagues: { 5: "RHML" }, players: [{ slug: "vaclav-chysky", name: "Václav Chýský", rhmlId: 1 }] };
    const byId = parsePlayers([{ id: 1, link: "https://rhml.cz/player/chysky-vaclav/", statistics: { 5: { 0: { name: "Season" }, 9: { name: "2026/2027", team: "<a>AB Neratovice</a>", gp: "3", g: 4, a: 3, p: 7, pim: 0 } }, 7: { 9: { name: "2026/2027", gp: 2 } } } }], cfg.site);
    const { rows, unknown } = playerRows(cfg, /** @type {any} */ (byId.get(1)), "2026/27");
    expect(rows).toEqual([{ season: "2026/27", club: "AB Neratovice", league: "RHML", gp: 3, g: 4, a: 3, pts: 7, pim: 0, gaa: null, svp: null, sources: ["https://rhml.cz/player/chysky-vaclav/"] }]);
    expect(unknown).toEqual(["league 7: 2 GP"]);
    expect(isRhmlRow(cfg)({ league: "RHML", sources: ["https://rhml.cz/player/chysky-vaclav/"] })).toBe(true);
    expect(() => parsePlayers({}, cfg.site)).toThrow();
  });

  it("sums PHM phase stats into one row per stage", () => {
    const cfg = { embedBase: "https://e/embed", competitionName: "PHM Cup" };
    const phase = (/** @type {string} */ phaseName, /** @type {number} */ gp) => ({ competitionId: "c", competitionName: "PHM Cup", seasonId: "s", seasonName: "2026-2027", groupId: "g", groupName: "SPORT divize 26-27", phaseId: phaseName, phaseName, players: [{ PlayerId: "P", TeamId: "T", Team: "Roosters", GP: gp, G: 1, A: 2, P: 3, PIM: "0" }], goalies: [] });
    const rows = buildRows(cfg, [phase("Základní část", 6), phase("Playoff", 1)], new Set(["P"]));
    expect(rows.map((r) => [r.league, r.gp])).toEqual([["PHM Cup – Sport divize", 6], ["PHM Cup – Sport divize – play-off", 1]]);
    expect(isPhmRow({ league: rows[0]?.league, sources: rows[0]?.sources }, cfg)).toBe(true);
  });
});

describe("applySources", () => {
  it("changes only people whose rows changed and skips unknown slugs", () => {
    const careers = { "lukas-jeschke": { hclanyUrl: null, active: true, rows: [lanyRow()] } };
    const src = { name: "hclany", owned: isHclanyRow(HC), rows: new Map([["lukas-jeschke", [{ season: "2026/27", club: "HC Lány", league: "BNB Cup 2. liga", gp: 4, g: 2, a: 12, pts: 14, sources: [GS, HC.statsPage] }]], ["nobody", []]]) };
    const log = vi.fn();
    const { changed, careers: next } = applySources(careers, [src], "2026/27", log);
    expect(changed).toEqual([]);
    expect(next).toEqual(careers);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/nobody has no entry/));
  });
});

describe("run", () => {
  const repo = (/** @type {unknown} */ careers) => {
    const root = mkdtempSync(join(tmpdir(), "careers-"));
    mkdirSync(join(root, "data/players"), { recursive: true });
    writeFileSync(join(root, "data/players/careers-sources.json"), JSON.stringify({ hclany: HC }));
    writeFileSync(join(root, "data/players/careers.json"), JSON.stringify(careers));
    return root;
  };
  const now = new Date("2026-12-13T06:00:00Z");
  const careers = { "lukas-jeschke": { hclanyUrl: null, active: true, rows: [lanyRow(), oldRow] } };
  const respond = (/** @type {unknown} */ body, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: ok ? 200 : 503, json: async () => body })));

  it("writes the refreshed season and the state, then waits 20 hours", async () => {
    const root = repo(careers);
    respond(snapshot(6, 4, 13));
    const log = vi.fn();
    expect(await run({ root, argv: [], now, log, warn: log })).toEqual({ written: true, changed: ["lukas-jeschke"] });
    const saved = JSON.parse(readFileSync(join(root, "data/players/careers.json"), "utf8"));
    expect(saved["lukas-jeschke"].rows[0]).toMatchObject({ gp: 6, g: 4, a: 13, pts: 17, pim: 0, inProgress: true });
    expect(saved["lukas-jeschke"].rows[1]).toEqual(oldRow);
    expect(await run({ root, argv: [], now, log, warn: log })).toEqual({ written: false, changed: [] });
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/less than 20 h ago/));
  });

  it("writes nothing on a dry run, a broken response or a network error", async () => {
    const root = repo(careers);
    const before = readFileSync(join(root, "data/players/careers.json"), "utf8");
    const warn = vi.fn();
    respond(snapshot(6, 4, 13));
    expect(await run({ root, argv: ["--dry-run"], now, log: () => {}, warn })).toEqual({ written: false, changed: ["lukas-jeschke"] });
    respond({ scoring: { players: "nope" } });
    expect(await run({ root, argv: ["--force"], now, log: () => {}, warn })).toEqual({ written: false, changed: [] });
    respond({}, false);
    expect(await run({ root, argv: ["--force"], now, log: () => {}, warn })).toEqual({ written: false, changed: [] });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(readFileSync(join(root, "data/players/careers.json"), "utf8")).toBe(before);
  });

  it("does nothing without a config", async () => {
    const root = mkdtempSync(join(tmpdir(), "careers-"));
    const warn = vi.fn();
    expect(await run({ root, argv: [], now, log: () => {}, warn })).toEqual({ written: false, changed: [] });
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/missing/));
  });
});

describe("PHM helpers", () => {
  it("names divisions, stages and seasons", () => {
    expect(seasonLabel("2026-2027")).toBe("2026/27");
    expect(seasonLabel("x")).toBe("x");
    expect(divisionLabel("HOBBY FIRE divize 26-27")).toBe("Hobby Fire");
    expect(phaseStage("Předkolo")).toBe("playoff");
    expect(phaseStage("Pohár naděje 26-27")).toBe("Pohár naděje");
    expect(leagueName("PHM Cup", "Ostatní", "regular")).toBe("PHM Cup – ostatní zápasy");
    expect(leagueName("PHM Cup", "Sport", "Pohár naděje")).toBe("PHM Cup – Sport divize – Pohár naděje");
    const seasons = [{ name: "a", startDate: "2025-09-01", endDate: "2026-08-31" }, { name: "b", startDate: "2026-09-01", endDate: "2027-08-31" }, { name: "c", startDate: "2027-09-01" }];
    expect(pickCurrentSeason(seasons, "2026-12-13")?.name).toBe("b");
    expect(pickCurrentSeason([{ name: "a", startDate: "2025-09-01", endDate: "2026-01-01" }], "2026-12-13")?.name).toBe("a");
    expect(pickCurrentSeason([], "2026-12-13")).toBeNull();
  });

  it("keeps a goalie who also skated in two rows, a goalie-only record in one", () => {
    const cfg = { embedBase: "https://e/embed" };
    const base = { competitionId: "c", competitionName: "PHM Cup", seasonId: "s", seasonName: "2026-2027", groupId: "g", groupName: "Sport", phaseId: "p", phaseName: "Základní část" };
    const both = buildRows(cfg, [{ ...base, players: [{ PlayerId: "P", TeamId: "T", Team: "X", GP: 2, G: 1, A: 0, P: 1 }], goalies: [{ PlayerId: "P", TeamId: "T", Team: "X", GP: 1, GA: 3, Svs: 27 }] }], new Set(["P"]));
    expect(both.map((r) => [r.gp, r.g, r.svp])).toEqual([[2, 1, null], [1, null, 90]]);
    const same = buildRows(cfg, [{ ...base, players: [{ PlayerId: "P", TeamId: "T", Team: "X", GP: 1, G: 0, A: 0, P: 0 }], goalies: [{ PlayerId: "P", TeamId: "T", Team: "X", GP: 1, GA: 2, Svs: 0 }] }], new Set(["P"]));
    expect(same).toHaveLength(1);
    expect(same[0]).toMatchObject({ gaa: 2, svp: 0 });
  });
});

describe("fetchSources", () => {
  const cfg = {
    hclany: HC,
    rhml: { site: "https://rhml.cz", apiBase: "https://rhml.test/v2", leagues: { 5: "RHML" }, players: [{ slug: "vaclav-chysky", name: "V", rhmlId: 1 }, { slug: "gone", name: "G", rhmlId: 2 }] },
    phm: { apiBase: "https://phm.test", embedBase: "https://e/embed", competitionName: "PHM Cup", competitionIds: ["C"], players: [{ slug: "lukas-jeschke", name: "L", phmPlayerIds: ["P"] }] },
  };
  /** @param {Record<string, unknown>} routes */
  const route = (routes) => vi.stubGlobal("fetch", vi.fn(async (/** @type {string} */ url) => {
    const key = Object.keys(routes).find((k) => url.includes(k));
    return { ok: !!key, status: key ? 200 : 404, json: async () => (key ? routes[key] : null) };
  }));
  const season = { seasonId: "S", name: "2026-2027", startDate: "2026-09-01", endDate: "2027-08-31", Groups: [{ groupId: "G", name: "SPORT divize 26-27", Phases: [{ phaseId: "PH", name: "Základní část" }] }] };

  it("reads every source once and keys the rows by player", async () => {
    route({
      "snapshot.json": snapshot(),
      "rhml.test/v2/players": [{ id: 1, link: "https://rhml.cz/player/x/", statistics: { 5: { 1: { name: "2026/2027", team: "AB Neratovice", gp: 3, g: 1, a: 1, pim: 2 } } } }],
      competitionInfo: { Competitions: [{ competitionId: "C", name: "PHM Cup", Seasons: [season] }] },
      playersStats: [{ PlayerId: "P", TeamId: "T", Team: "Roosters", GP: 6, G: 6, A: 7, P: 13, PIM: "1.75" }],
      goaliesStats: [],
    });
    const log = vi.fn();
    const out = await fetchSources(cfg, "2026/27", "2026-12-13", log);
    expect(out.map((s) => s.name)).toEqual(["hclany", "rhml", "phm"]);
    expect(out[1]?.rows.get("vaclav-chysky")?.[0]).toMatchObject({ club: "AB Neratovice", pts: 2 });
    expect(out[2]?.rows.get("lukas-jeschke")?.[0]).toMatchObject({ club: "Roosters", league: "PHM Cup – Sport divize", gp: 6, pim: 1.75 });
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/gone — player 2 not in the response/));
  });

  it("skips a PHM season that is not the current one and fails on a broken competition list", async () => {
    route({ "snapshot.json": snapshot(), "rhml.test/v2/players": [], competitionInfo: { Competitions: [{ competitionId: "C", name: "PHM Cup", Seasons: [{ ...season, name: "2025-2026", startDate: "2025-09-01", endDate: "2026-08-31" }] }] } });
    const log = vi.fn();
    const out = await fetchSources({ ...cfg, rhml: { ...cfg.rhml, players: [] } }, "2026/27", "2026-12-13", log);
    expect(out[1]?.rows.get("lukas-jeschke")).toEqual([]);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/current PHM season is 2025\/26/));
    route({ "snapshot.json": snapshot(), competitionInfo: { Competitions: [] } });
    await expect(fetchSources({ phm: cfg.phm }, "2026/27", "2026-12-13", log)).rejects.toThrow(/no competitions/);
    route({ "snapshot.json": snapshot() });
    await expect(fetchSources({ phm: cfg.phm }, "2026/27", "2026-12-13", log)).rejects.toThrow(/HTTP 404/);
    await expect(fetchSources({ rhml: cfg.rhml }, "2026/27", "2026-12-13", log)).rejects.toThrow(/HTTP 404/);
  });
});
