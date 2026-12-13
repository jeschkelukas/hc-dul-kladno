import { describe, expect, it } from "vitest";
import type { Game, Season } from "./types";
import { allTimeGoalies, allTimeScoring, careerTotals, counted, decadeOf, gaa, gameLog, hasMarkedLineups, oursAgainst, played, playerSeasons, record, seasonOf, skaterRecord } from "./derive";

const game = (over: Partial<Game> = {}): Game => ({
  slug: "2013-12-21-x", seasonId: "2013-14", date: "2013-12-21", dateNote: null, time: null, venue: null, stage: null, round: null,
  home: "HC Důl Kladno", away: "X", ours: "home", opponent: "X", score: [11, 7], result: "w", annulled: false, scoreNote: null, onIce: null,
  shootout: null, periods: null, penaltiesCount: null, scorers: null, goals: null, lineup: null, goalies: null, penalties: null, pim: null,
  report: null, stars: null, links: [], sheet: null, notes: [], sources: [], ...over,
});
const lineup = (marked: boolean, players: { id: string; struck?: boolean; number?: number }[]) => ({
  marked, players: players.map((p) => ({ number: p.number ?? null, name: p.id, id: p.id, goalie: false, captain: null, struck: !!p.struck })),
});
const ref = (id: string) => ({ name: id, id, number: null });

describe("oursAgainst / record", () => {
  it("turns home:away into for:against", () => {
    expect(oursAgainst(game())).toEqual([11, 7]);
    expect(oursAgainst(game({ ours: "away", score: [6, 3] }))).toEqual([3, 6]);
    expect(oursAgainst(game({ score: null }))).toBeNull();
    expect(oursAgainst(game({ ours: null }))).toBeNull();
  });
  it("skips annulled and unplayed games", () => {
    const games = [game(), game({ ours: "away", score: [6, 3], result: "l" }), game({ annulled: true, score: [13, 6], result: "l" }), game({ score: null, result: null }), game({ score: [7, 7], result: "d" })];
    expect(counted(games)).toHaveLength(3);
    expect(record(games)).toEqual({ gp: 3, w: 1, d: 1, l: 1, gf: 21, ga: 20 });
  });
});

describe("gaa", () => {
  it("is goals against per 60 minutes", () => {
    expect(gaa(659, 44)).toBe(4.01);
    expect(gaa(60, 7)).toBe(7);
    expect(gaa(0, 3)).toBeNull();
    expect(gaa(null, 3)).toBeNull();
    expect(gaa(60, null)).toBeNull();
  });
});

describe("played", () => {
  it("trusts events over everything", () => {
    const g = game({ lineup: lineup(true, [{ id: "a", struck: true }]), goals: [{ period: 1, clock: "1:00", side: "home", ours: true, scorer: ref("a"), assists: [], score: [1, 0], type: null, uncertain: false }] });
    expect(played(g, "a")).toBe(true);
  });
  it("reads marked and unmarked line-ups", () => {
    const marked = game({ lineup: lineup(true, [{ id: "a" }, { id: "b", struck: true }]) });
    expect(played(marked, "a")).toBe(true);
    expect(played(marked, "b")).toBe(false);
    expect(played(marked, "c")).toBe(false);
    const unmarked = game({ lineup: lineup(false, [{ id: "a" }]) });
    expect(played(unmarked, "a")).toBeNull();
    expect(played(unmarked, "c")).toBeNull();
    expect(played(game(), "a")).toBeNull();
  });
  it("counts assists, penalties, goalies and plain scorer lists", () => {
    const g = game({
      goals: [{ period: 1, clock: null, side: "home", ours: true, scorer: ref("x"), assists: [ref("b")], score: [1, 0], type: null, uncertain: false }],
      penalties: [{ period: 1, clock: "2:00", side: "home", ours: true, player: ref("c"), minutes: 2, offence: null, uncertain: false }],
      goalies: [{ ...ref("d"), side: "home", ours: true, from: null }],
    });
    expect(["b", "c", "d"].map((id) => played(g, id))).toEqual([true, true, true]);
    expect(played(game({ scorers: { home: [{ name: "e", id: "e", goals: 2 }] } }), "e")).toBe(true);
  });
});

describe("gameLog / skaterRecord", () => {
  const games = [
    game({ lineup: lineup(true, [{ id: "a", number: 89 }]), goals: [{ period: 1, clock: "1:00", side: "home", ours: true, scorer: ref("a"), assists: [ref("b")], score: [1, 0], type: null, uncertain: false }], penalties: [{ period: 2, clock: "30:00", side: "home", ours: true, player: ref("a"), minutes: 2, offence: null, uncertain: false }] }),
    game({ result: "l", ours: "away", score: [5, 2], lineup: lineup(false, [{ id: "a" }]) }),
    game({ result: "d", score: [3, 3], lineup: lineup(true, [{ id: "a", struck: true }]) }),
    game({ annulled: true, result: "d", score: [7, 7], lineup: lineup(true, [{ id: "a" }]) }),
  ];
  it("lists certain and listed games with points", () => {
    const log = gameLog(games, "a");
    expect(log.map((r) => [r.certain, r.g, r.a, r.pim, r.number, r.result])).toEqual([[true, 1, 0, 2, 89, "w"], [false, 0, 0, 0, null, "l"], [true, 0, 0, 0, null, null]]);
    expect(log[1]!.score).toEqual([2, 5]);
  });
  it("counts W/D/L only on marked line-ups", () => {
    expect(skaterRecord(games, "a")).toEqual({ known: 1, w: 1, d: 0, l: 0 });
    expect(hasMarkedLineups(games)).toBe(true);
    expect(hasMarkedLineups([game()])).toBe(false);
  });
});

describe("playerSeasons / totals", () => {
  const season = (id: string, over: Partial<Season> = {}): Season => ({
    id, label: id, competition: { cs: "", en: "" }, placement: { rank: 1, of: 2, cs: "", en: "" }, keyFact: { cs: "", en: "" }, level: "full",
    gamesNote: null, games: [], tables: [], phases: [], stats: null, roster: null, sources: [], ...over,
  });
  const stats = (skaters: { id: string; gp: number; g: number; a: number; pim: number; number?: number }[], goalies: { id: string }[] = []) => ({
    columns: "full" as const, source: { label: "", labelEn: "" }, published: null, notes: [],
    skaters: skaters.map((s) => ({ name: s.id, number: s.number ?? null, pts: s.g + s.a, ...s })),
    goalies: goalies.map((g) => ({ name: g.id, number: 1, gp: 5, g: null, a: 1, pts: null, pim: 2, min: 300, ga: 20, w: 2, d: 0, l: 3, so: 0, ...g })),
  });
  const seasons = [
    season("2012-13", { stats: stats([{ id: "a", gp: 10, g: 5, a: 3, pim: 4, number: 91 }, { id: "b", gp: 2, g: 0, a: 0, pim: 0 }], [{ id: "k" }]) }),
    season("2013-14", { stats: stats([{ id: "a", gp: 12, g: 6, a: 6, pim: 2 }]), roster: [{ id: "b", number: 7, position: "D", captain: null }] }),
    season("2014-15", { stats: { ...stats([]), interim: [{ id: "c", name: "c", number: 10, gp: 3, g: 1, a: 1, pts: 2, pim: 0, asOf: "2015-02-07", source: { label: "", labelEn: "" } }] } }),
    season("2015-16"),
  ];
  it("builds season lines from stats, interim rows and rosters", () => {
    expect(playerSeasons(seasons, "a").map((l) => [l.season.id, l.number, l.skater?.g])).toEqual([["2012-13", 91, 5], ["2013-14", null, 6]]);
    expect(playerSeasons(seasons, "b").map((l) => [l.season.id, l.rosterOnly, l.number])).toEqual([["2012-13", false, null], ["2013-14", true, 7]]);
    expect(playerSeasons(seasons, "c").map((l) => [l.interim, l.number])).toEqual([[true, 10]]);
    expect(playerSeasons(seasons, "k")[0]!.goalie?.min).toBe(300);
    expect(playerSeasons(seasons, "zzz")).toEqual([]);
  });
  it("adds up careers and the all-time scoring", () => {
    expect(careerTotals(playerSeasons(seasons, "a"))).toEqual({ seasons: 2, gp: 22, g: 11, a: 9, pts: 20, pim: 6 });
    expect(careerTotals(playerSeasons(seasons, "k"))).toEqual({ seasons: 1, gp: 5, g: 0, a: 1, pts: 1, pim: 2 });
    expect(allTimeScoring(seasons).map((r) => [r.id, r.pts, r.seasons])).toEqual([["a", 20, 2], ["b", 0, 1]]);
  });
  it("adds up the all-time goalies, most minutes first", () => {
    const more = [...seasons, season("2016-17", { stats: stats([], [{ id: "k" }, { id: "j", min: 60, ga: 7, w: 0, l: 1, so: 0 } as { id: string }]) })];
    expect(allTimeGoalies(more).map((r) => [r.id, r.seasons, r.gp, r.min, r.ga, r.w, r.l])).toEqual([["k", 2, 10, 600, 40, 4, 6], ["j", 1, 5, 60, 7, 0, 1]]);
  });
});

describe("dates", () => {
  it("maps dates to seasons and decades", () => {
    expect(seasonOf("2013-12-21")).toBe("2013-14");
    expect(seasonOf("2014-03-01")).toBe("2013-14");
    expect(seasonOf("1999-09-01")).toBe("1999-00");
    expect(decadeOf("1994-95")).toBe(1990);
    expect(decadeOf("2010-11")).toBe(2010);
  });
});
