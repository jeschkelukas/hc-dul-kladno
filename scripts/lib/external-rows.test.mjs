// @ts-check
import { describe, expect, it } from "vitest";
import { decreased, guardSeasonRows, mergeOwnedSeasonRows, seasonOfDate, withRowSources } from "./external-rows.mjs";

const row = (/** @type {string} */ season, over = {}) => ({ season, club: "AB Neratovice", league: "RHML", gp: 5, g: 2, a: 3, pts: 5, pim: 0, sources: ["https://rhml.cz/player/x/"], ...over });

describe("seasonOfDate", () => {
  it("starts a season in July", () => {
    expect(seasonOfDate("2026-12-12")).toBe("2026/27");
    expect(seasonOfDate("2027-03-01")).toBe("2026/27");
    expect(seasonOfDate("2027-06-30")).toBe("2026/27");
    expect(seasonOfDate("2027-07-01")).toBe("2027/28");
    expect(seasonOfDate("2099-09-01")).toBe("2099/00");
  });
});

describe("guardSeasonRows", () => {
  it("lists the counts that went down", () => {
    expect(decreased(row("x"), row("x", { gp: 4, pts: 6, pim: 0 }))).toEqual(["gp"]);
    expect(decreased(row("x"), row("x", { g: null }))).toEqual(["g"]);
    expect(decreased(row("x", { g: null }), row("x", { g: 0 }))).toEqual([]);
  });

  it("takes higher or equal numbers and new rows", () => {
    const fresh = [row("s", { gp: 6, pts: 7 }), row("s", { club: "Danzas Hockey Team", gp: 1 })];
    expect(guardSeasonRows([row("s")], fresh)).toEqual({ rows: fresh, kept: [] });
  });

  it("keeps the stored row when a number would go down or the row disappears", () => {
    const stored = [row("s"), row("s", { club: "Danzas Hockey Team" })];
    const { rows, kept } = guardSeasonRows(stored, [row("s", { gp: 4 })]);
    expect(rows).toEqual(stored);
    expect(kept).toEqual([
      "AB Neratovice (RHML): gp would go down, previous values kept",
      "Danzas Hockey Team (RHML): no longer listed by the source, previous row kept",
    ]);
  });

  it("tells a goalie row from a skater row of the same club", () => {
    const goalie = row("s", { g: null, a: null, pts: null, gp: 2 });
    expect(guardSeasonRows([goalie], [row("s", { gp: 1 })]).rows).toEqual([row("s", { gp: 1 }), goalie]);
  });
});

describe("mergeOwnedSeasonRows", () => {
  const owned = (/** @type {{ sources?: string[] }} */ e) => (e.sources ?? []).some((u) => u.includes("/player/"));

  it("replaces the owned rows of the season in place and carries their honours over", () => {
    const honours = [{ cs: "Vítěz", en: "Winner" }];
    const entries = [row("2025/26"), row("2026/27", { honours }), row("2026/27", { sources: ["https://rhml.cz/event/1/"] })];
    const merged = mergeOwnedSeasonRows(entries, "2026/27", [row("2026/27", { gp: 9 })], owned);
    expect(merged.map((e) => [e.season, e.gp, e.sources?.[0]])).toEqual([["2025/26", 5, "https://rhml.cz/player/x/"], ["2026/27", 9, "https://rhml.cz/player/x/"], ["2026/27", 5, "https://rhml.cz/event/1/"]]);
    expect(merged[1]?.honours).toEqual(honours);
  });

  it("keeps a row's own honours", () => {
    const own = [{ cs: "Nové", en: "New" }];
    const merged = mergeOwnedSeasonRows([row("s", { honours: [{ cs: "Staré", en: "Old" }] })], "s", [row("s", { honours: own })], owned);
    expect(merged[0]?.honours).toEqual(own);
  });

  it("places a new season after the earlier ones and leaves the entries alone without rows", () => {
    const entries = [row("2024/25"), row("2027/28")];
    expect(mergeOwnedSeasonRows(entries, "2026/27", [row("2026/27")], owned).map((e) => e.season)).toEqual(["2024/25", "2026/27", "2027/28"]);
    expect(mergeOwnedSeasonRows([row("2024/25")], "2026/27", [row("2026/27")], owned).map((e) => e.season)).toEqual(["2024/25", "2026/27"]);
    expect(mergeOwnedSeasonRows(entries, "2026/27", [], owned)).toBe(entries);
  });
});

describe("withRowSources", () => {
  it("adds the row sources once, in order", () => {
    expect(withRowSources(["a"], [{ sources: ["b", "a"] }, { sources: ["b", "c"] }, {}])).toEqual(["a", "b", "c"]);
  });
});
