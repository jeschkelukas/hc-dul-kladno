// @ts-check
// Pure helpers of the PHM Cup updater (the network entry point main() is not run here).
import { describe, expect, it, vi } from "vitest";
import {
  buildRows, divisionLabel, embedUrl, fetchSeasonPhases, leagueName, mergeSeasonRows, norm, phaseStage, pickCurrentSeason, seasonLabel,
} from "./update.mjs";

/** @import { PhmPhase, PhmStatLine } from "./update.mjs" */

const cfg = { embedBase: "https://hms.test/embed", competitionName: "PHM Cup" };

/** @param {Partial<PhmPhase>} over @returns {PhmPhase} */
const phase = (over) => ({
  competitionId: "C", competitionName: "PHM Cup", seasonId: "S", seasonName: "2026-2027", groupId: "G1", groupName: "TOP divize 26-27",
  phaseId: "P1", phaseName: "Základní část 26-27", players: [], goalies: [], ...over,
});
/** @param {Partial<PhmStatLine>} over @returns {PhmStatLine} */
const line = (over) => ({ PlayerId: "ME", TeamId: "T1", Team: " Roosters ", GP: 0, ...over });

describe("labels", () => {
  it("normalises names for comparison", () => {
    expect(norm("  Lukáš   JESCHKE ")).toBe("lukas jeschke");
    expect(norm(null)).toBe("");
  });

  it("writes seasons as 2026/27", () => {
    expect(seasonLabel("2026-2027")).toBe("2026/27");
    expect(seasonLabel("2026 / 27")).toBe("2026/27");
    expect(seasonLabel("Sezóna X")).toBe("Sezóna X");
  });

  it("writes divisions in title case", () => {
    expect(divisionLabel("SUPER divize 22-23")).toBe("Super");
    expect(divisionLabel("HOBBY FIRE")).toBe("Hobby Fire");
    expect(divisionLabel("Top divize 21-22")).toBe("Top");
    expect(divisionLabel("phm liga")).toBe("PHM Liga");
  });

  it("maps phases to stages", () => {
    expect(phaseStage("Základní část 26-27")).toBe("regular");
    expect(phaseStage("Play-off")).toBe("playoff");
    expect(phaseStage("PLAYOFF 2027")).toBe("playoff");
    expect(phaseStage("Předkolo")).toBe("playoff");
    expect(phaseStage("POHÁR NADĚJE 2027")).toBe("Pohár naděje");
  });

  it("names the league row", () => {
    expect(leagueName("PHM Cup", "TOP divize 26-27", "regular")).toBe("PHM Cup – Top divize");
    expect(leagueName("PHM Cup", "TOP divize 26-27", "playoff")).toBe("PHM Cup – Top divize – play-off");
    expect(leagueName("PHM Cup", "Ostatní", "Pohár naděje")).toBe("PHM Cup – ostatní zápasy – Pohár naděje");
  });

  it("links the public embed of a stats table", () => {
    expect(embedUrl(cfg, "players_stats", "C", "S", "G", "P")).toBe("https://hms.test/embed/players_stats?lang=cs&competitionIds=C&seasonId=S&groupId=G&phaseId=P");
  });
});

describe("buildRows", () => {
  it("sums a skater's phases per team, division and stage, regular season first", () => {
    const rows = buildRows(cfg, [
      phase({ phaseId: "PO", phaseName: "Play-off", players: [line({ GP: 2, G: 1, A: 1, P: 2, PIM: "2" })] }),
      phase({ players: [line({ GP: 5, G: 3, A: 2, P: 5, PIM: 4 }), line({ PlayerId: "OTHER", GP: 9 })] }),
      phase({ phaseId: "P2", phaseName: "Základní část 26-27", players: [line({ GP: 1, G: 1, P: 1 })] }),
    ], new Set(["ME"]));
    expect(rows).toEqual([
      {
        season: "2026/27", club: "Roosters", league: "PHM Cup – Top divize", gp: 6, g: 4, a: 2, pts: 6, pim: 4, gaa: null, svp: null,
        sources: [
          "https://hms.test/embed/players_stats?lang=cs&competitionIds=C&seasonId=S&groupId=G1&phaseId=P1",
          "https://hms.test/embed/players_stats?lang=cs&competitionIds=C&seasonId=S&groupId=G1&phaseId=P2",
        ],
      },
      {
        season: "2026/27", club: "Roosters", league: "PHM Cup – Top divize – play-off", gp: 2, g: 1, a: 1, pts: 2, pim: 2, gaa: null, svp: null,
        sources: ["https://hms.test/embed/players_stats?lang=cs&competitionIds=C&seasonId=S&groupId=G1&phaseId=PO"],
      },
    ]);
  });

  it("writes one row for a goalie listed in both tables with the same games", () => {
    const [row, ...rest] = buildRows(cfg, [phase({ players: [line({ GP: 4 })], goalies: [line({ GP: 4, GA: 10, Svs: 90 })] })], new Set(["ME"]));
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ gp: 4, g: 0, gaa: 2.5, svp: 90 });
  });

  it("writes two rows when a skater once stood in goal", () => {
    const rows = buildRows(cfg, [phase({ players: [line({ GP: 6, G: 2, P: 2 })], goalies: [line({ GP: 1, GA: 3, Svs: 0 })] })], new Set(["ME"]));
    expect(rows.map((r) => [r.gp, r.g, r.gaa, r.svp, r.sources.length])).toEqual([[6, 2, null, null, 1], [1, null, 3, 0, 1]]);
    expect(rows[1]?.sources[0]).toContain("/goalies_stats");
  });

  it("skips lines without games and players not mapped", () => {
    expect(buildRows(cfg, [phase({ players: [line({ GP: 0 })], goalies: [line({ GP: 0 })] })], new Set(["ME"]))).toEqual([]);
    expect(buildRows(cfg, [phase({ players: [line({ GP: 3 })] })], new Set(["SOMEONE"]))).toEqual([]);
    const [goalie] = buildRows(cfg, [phase({ goalies: [line({ GP: 2, GA: 0, Svs: 0 })] })], new Set(["ME"]));
    expect(goalie).toMatchObject({ gaa: 0, svp: null });
  });
});

describe("mergeSeasonRows", () => {
  const src = "https://hms.test/embed/players_stats?lang=cs&x";
  const row = (/** @type {string} */ season, /** @type {string} */ league, over = {}) => ({ season, club: "Roosters", league, gp: 1, g: 0, a: 0, pts: 0, pim: 0, gaa: null, svp: null, sources: [src], ...over });

  it("replaces only this season's PHM rows, in place, and keeps their honours", () => {
    const honours = [{ cs: "Vítěz", en: "Winner" }];
    const entries = [
      row("2025/26", "PHM Cup – Top divize"),
      row("2026/27", "PHM Cup – Top divize", { gp: 3, honours }),
      { season: "2026/27", club: "HC Lány", league: "BNB Cup 2. liga", sources: ["https://mini.gamestats.cz"] },
      row("2026/27", "PHM Cup – Top divize – play-off", { sources: ["https://hms.test/embed/games?lang=cs"] }),
    ];
    const merged = mergeSeasonRows(cfg, entries, "2026/27", [row("2026/27", "PHM Cup – Top divize", { gp: 7 })]);
    expect(merged.map((e) => [e.season, e.league, e.gp])).toEqual([
      ["2025/26", "PHM Cup – Top divize", 1],
      ["2026/27", "PHM Cup – Top divize", 7],
      ["2026/27", "BNB Cup 2. liga", undefined],
      ["2026/27", "PHM Cup – Top divize – play-off", 1],
    ]);
    expect(merged[1]?.honours).toEqual(honours);
  });

  it("puts a new season after the earlier ones", () => {
    const merged = mergeSeasonRows(cfg, [row("2024/25", "PHM Cup – Top divize"), row("2027/28", "PHM Cup – Top divize")], "2026/27", [row("2026/27", "PHM Cup – Super divize")]);
    expect(merged.map((e) => e.season)).toEqual(["2024/25", "2026/27", "2027/28"]);
    expect(mergeSeasonRows(cfg, [row("2024/25", "x")], "2026/27", [row("2026/27", "PHM Cup – Top divize")]).map((e) => e.season)).toEqual(["2024/25", "2026/27"]);
  });

  it("changes nothing without new rows", () => {
    const entries = [row("2026/27", "PHM Cup – Top divize")];
    expect(mergeSeasonRows(cfg, entries, "2026/27", [])).toBe(entries);
  });
});

describe("pickCurrentSeason", () => {
  const seasons = [
    { name: "2024-2025", startDate: "2024-09-01", endDate: "2025-04-30" },
    { name: "2025-2026", startDate: "2025-09-01", endDate: "2026-04-30" },
    { name: "2026-2027", startDate: "2026-09-01", endDate: "2027-04-30" },
    { name: "next", startDate: "2027-09-01" },
    { name: "undated" },
  ];

  it("takes the season running today", () => {
    expect(pickCurrentSeason(seasons, "2026-12-07")?.name).toBe("2026-2027");
  });

  it("takes the latest started season between seasons", () => {
    expect(pickCurrentSeason(seasons, "2026-06-15")?.name).toBe("2025-2026");
  });

  it("returns null before any season", () => {
    expect(pickCurrentSeason(seasons, "2020-01-01")).toBeNull();
  });
});

describe("fetchSeasonPhases", () => {
  const competition = { competitionId: "C", name: "PHM", Seasons: [] };
  const season = { seasonId: "S", name: "2026-2027", Groups: [{ groupId: "G", name: "TOP divize", Phases: [{ phaseId: "P", name: "Základní část" }] }] };
  const apiCfg = { ...cfg, apiBase: "https://api.test", competitionIds: ["C"], timeoutMs: 1000 };

  it("reads both stats tables of every phase", async () => {
    const fetchMock = vi.fn(async (/** @type {string} */ url) => Response.json(url.includes("players") ? [line({ GP: 1 })] : []));
    vi.stubGlobal("fetch", fetchMock);
    const phases = await fetchSeasonPhases(apiCfg, competition, season);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(["https://api.test/playersStats?phaseId=P", "https://api.test/goaliesStats?phaseId=P"]);
    expect(phases).toEqual([expect.objectContaining({ competitionName: "PHM Cup", seasonName: "2026-2027", groupName: "TOP divize", phaseName: "Základní část", goalies: [] })]);
  });

  it("fails on HTTP errors and unexpected payloads", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    await expect(fetchSeasonPhases(apiCfg, competition, season)).rejects.toThrow("HTTP 500");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: true })));
    await expect(fetchSeasonPhases(apiCfg, competition, season)).rejects.toThrow("unexpected stats payload for phase P");
  });
});
