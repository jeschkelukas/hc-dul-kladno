import { describe, expect, it } from "vitest";
import { rankRows, type ScoringRow } from "./stats";

const row = (name: string, pts: number | null, g: number | null, gp: number | null): ScoringRow =>
  ({ rank: null, name, href: null, number: null, position: null, gp, g, a: null, pts, pim: null, leagueRank: null, photo: null });
const ranks = (rows: ScoringRow[]) => rankRows(rows).map((r) => `${r.rank} ${r.name}`);

describe("rankRows", () => {
  it("ranks by points, then goals, then fewer games", () => {
    expect(ranks([row("A", 8, 2, 5), row("B", 10, 4, 5), row("C", 10, 5, 6), row("D", 10, 4, 4)]))
      .toEqual(["1. C", "2. D", "3. B", "4. A"]);
  });

  it("shares a number on a full tie and skips the places the tied players took (1224)", () => {
    const ranked = ranks([row("Č", 10, 4, 5), row("A", 10, 4, 5), row("B", 10, 5, 6), row("D", 10, 4, 4), row("E", null, null, null)]);
    expect(ranked).toEqual(["1. B", "2. D", "3. A", "3. Č", "5. E"]);
  });

  it("continues after a tie of three with the position, not the next number (14., 14., 14., 17.)", () => {
    const leaders = Array.from({ length: 13 }, (_, i) => row(`P${String(i).padStart(2, "0")}`, 40 - i, 0, 1));
    const ranked = rankRows([...leaders, row("X", 5, 1, 3), row("Y", 5, 1, 3), row("Z", 5, 1, 3), row("W", 4, 1, 3)]);
    expect(ranked.slice(13).map((r) => `${r.rank} ${r.name}`)).toEqual(["14. X", "14. Y", "14. Z", "17. W"]);
  });

  it("does not tie players who only share points", () => {
    expect(ranks([row("A", 6, 2, 4), row("B", 6, 3, 4), row("C", 6, 3, 5)])).toEqual(["1. B", "2. C", "3. A"]);
  });

  it("keeps the input untouched and handles an empty table", () => {
    const input = [row("A", 1, 0, 1), row("B", 2, 0, 1)];
    rankRows(input);
    expect(input.map((r) => r.rank)).toEqual([null, null]);
    expect(rankRows([])).toEqual([]);
  });
});
