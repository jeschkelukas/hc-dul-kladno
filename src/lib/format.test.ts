import { describe, expect, it } from "vitest";
import { runInLocale } from "../i18n";
import {
  count, countdown, decimal, flipName, formatDate, formatDateLong, initials, monthLabel, plural, pragueToday,
  seasonLabel, seasonOfDate, slugify, splitName, sumBy,
} from "./format";

const en = <T>(fn: () => T): T => runInLocale("en", fn);

describe("formatDate", () => {
  it("writes Czech dates with the weekday by default", () => {
    expect(formatDate("2026-12-18")).toBe("pá 18. 12. 2026");
    expect(formatDate("2026-12-18 20:15")).toBe("pá 18. 12. 2026");
  });

  it("can leave out the weekday and the year", () => {
    expect(formatDate("2026-12-18", { weekday: false })).toBe("18. 12. 2026");
    expect(formatDate("2026-12-18", { year: false })).toBe("pá 18. 12.");
    expect(formatDate("2026-01-04", { weekday: false, year: false })).toBe("4. 1.");
  });

  it("writes English dates on English pages", () => {
    expect(en(() => formatDate("2026-12-18"))).toBe("Fri 18 Dec 2026");
    expect(en(() => formatDate("2027-03-01", { weekday: false, year: false }))).toBe("1 Mar");
  });

  it("does not shift the day across time zones or DST changes", () => {
    expect(formatDate("2026-03-29")).toBe("ne 29. 3. 2026");
    expect(formatDate("2026-10-25")).toBe("ne 25. 10. 2026");
  });
});

describe("formatDateLong and monthLabel", () => {
  it("uses the genitive month in Czech", () => {
    expect(formatDateLong("2026-12-18")).toBe("18. prosince 2026");
    expect(formatDateLong("2027-07-01")).toBe("1. července 2027");
    expect(en(() => formatDateLong("2026-12-18"))).toBe("18 December 2026");
  });

  it("uses the nominative month for month headings", () => {
    expect(monthLabel("2026-12-01")).toBe("prosinec 2026");
    expect(en(() => monthLabel("2026-12-01"))).toBe("December 2026");
  });
});

describe("numbers", () => {
  it("uses a decimal comma in Czech and a point in English", () => {
    expect(decimal(3.8)).toBe("3,80");
    expect(decimal(2.456, 1)).toBe("2,5");
    expect(en(() => decimal(3.8))).toBe("3.80");
  });

  it("chooses the Czech plural form", () => {
    expect(plural(0, "gól", "góly", "gólů")).toBe("0 gólů");
    expect(plural(1, "gól", "góly", "gólů")).toBe("1 gól");
    expect(plural(2, "gól", "góly", "gólů")).toBe("2 góly");
    expect(plural(4, "gól", "góly", "gólů")).toBe("4 góly");
    expect(plural(5, "gól", "góly", "gólů")).toBe("5 gólů");
  });

  it("counts in the language of the page", () => {
    const cs: [string, string, string] = ["zápas", "zápasy", "zápasů"];
    const enForms: [string, string] = ["game", "games"];
    expect(count(3, cs, enForms)).toBe("3 zápasy");
    expect(en(() => count(1, cs, enForms))).toBe("1 game");
    expect(en(() => count(3, cs, enForms))).toBe("3 games");
  });

  it("sums values and treats missing ones as zero", () => {
    expect(sumBy([{ g: 1 }, { g: null }, { g: 3 }, {}], (x: { g?: number | null }) => x.g)).toBe(4);
    expect(sumBy([], () => 1)).toBe(0);
  });
});

describe("names", () => {
  it("turns GameStats 'Surname First' into 'First Surname'", () => {
    expect(flipName("Jeschke Lukáš")).toBe("Lukáš Jeschke");
    expect(flipName("  Švácha   Jiří ")).toBe("Jiří Švácha");
    expect(flipName("Brankář")).toBe("Brankář");
  });

  it("splits a name into first names and surname", () => {
    expect(splitName("Jan Novák")).toEqual({ first: "Jan", last: "Novák" });
    expect(splitName("Jan Petr Novák")).toEqual({ first: "Jan Petr", last: "Novák" });
    expect(splitName("Novák")).toEqual({ first: "", last: "Novák" });
  });

  it("makes initials for teams without a logo", () => {
    expect(initials("Kralovice 1944")).toBe("K");
    expect(initials("Old Stars")).toBe("OS");
    expect(initials("Delfins Zátiší Praha")).toBe("DZ");
    expect(initials("1944")).toBe("?");
  });

  it("slugifies Czech text", () => {
    expect(slugify("Nové Strašecí")).toBe("nove-straseci");
    expect(slugify("  HC Lány – B!  ")).toBe("hc-lany-b");
  });
});

describe("days and seasons", () => {
  it("counts down to a game in words", () => {
    expect(countdown("2026-12-07", "2026-12-07")).toBe("dnes");
    expect(countdown("2026-12-08 20:15", "2026-12-07")).toBe("zítra");
    expect(countdown("2026-12-10", "2026-12-07")).toBe("za 3 dny");
    expect(countdown("2026-12-20", "2026-12-07")).toBe("za 13 dní");
    expect(countdown("2026-12-06", "2026-12-07")).toBe("");
    expect(en(() => countdown("2026-12-07", "2026-12-07"))).toBe("today");
    expect(en(() => countdown("2026-12-08", "2026-12-07"))).toBe("tomorrow");
    expect(en(() => countdown("2026-12-12", "2026-12-07"))).toBe("in 5 days");
  });

  it("counts whole days across the change to summer time", () => {
    expect(countdown("2027-03-29", "2027-03-27")).toBe("za 2 dny");
  });

  it("gives today's date in Prague", () => {
    expect(pragueToday(new Date("2026-12-07T22:30:00Z"))).toBe("2026-12-07");
    expect(pragueToday(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
    expect(pragueToday(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
  });

  it("maps a date to its August–July season", () => {
    expect(seasonOfDate("2026-12-18")).toBe("2026-27");
    expect(seasonOfDate("2027-07-31")).toBe("2026-27");
    expect(seasonOfDate("2027-08-01")).toBe("2027-28");
    expect(seasonOfDate("1999-09-01")).toBe("1999-00");
    expect(seasonLabel("2026-27")).toBe("2026/27");
  });
});
