import { describe, expect, it } from "vitest";
import { localeOf, pathIn, seoPaths, splitPath, toCs, toEn } from "./routes";

describe("splitPath", () => {
  it("separates the path from its query string and fragment", () => {
    expect(splitPath("/a/b/?x=1#y")).toEqual(["/a/b/", "?x=1#y"]);
    expect(splitPath("/a/#y")).toEqual(["/a/", "#y"]);
    expect(splitPath("/a/")).toEqual(["/a/", ""]);
  });
});

describe("toEn", () => {
  it("maps the home page and every section", () => {
    expect(toEn("/")).toBe("/en/");
    expect(toEn("/zapasy/")).toBe("/en/games/");
    expect(toEn("/zapas/2013-12-21-hc-1988-kladno/")).toBe("/en/game/2013-12-21-hc-1988-kladno/");
    expect(toEn("/tabulka/")).toBe("/en/standings/");
    expect(toEn("/statistiky/2013-14/")).toBe("/en/stats/2013-14/");
    expect(toEn("/soupiska/")).toBe("/en/roster/");
    expect(toEn("/hrac/lukas-jeschke/")).toBe("/en/player/lukas-jeschke/");
    expect(toEn("/galerie/2013-09-29-trenink-na-1-plose/")).toBe("/en/gallery/2013-09-29-trenink-na-1-plose/");
    expect(toEn("/klub/")).toBe("/en/club/");
    expect(toEn("/sezony/2006-07/")).toBe("/en/seasons/2006-07/");
    expect(toEn("/kronika/")).toBe("/en/chronicle/");
    expect(toEn("/kontakt/")).toBe("/en/contact/");
    expect(toEn("/soukromi/")).toBe("/en/privacy/");
    expect(toEn("/404/")).toBe("/en/404/");
  });

  it("translates news filters, but not article slugs", () => {
    expect(toEn("/aktuality/")).toBe("/en/news/");
    expect(toEn("/aktuality/reporty/")).toBe("/en/news/reports/");
    expect(toEn("/aktuality/klub/")).toBe("/en/news/club/");
    expect(toEn("/aktuality/2014-03-01-hc-dul-kladno-sk-velc-zilina/")).toBe("/en/news/2014-03-01-hc-dul-kladno-sk-velc-zilina/");
    expect(toEn("/aktuality/x/klub/")).toBe("/en/news/x/club/");
    expect(toEn("/aktuality/x/y/klub/")).toBe("/en/news/x/y/klub/");
  });

  it("keeps the query string, the fragment and a missing trailing slash", () => {
    expect(toEn("/zapasy/2013-14/?x=b#leden")).toBe("/en/games/2013-14/?x=b#leden");
    expect(toEn("/klub#historie")).toBe("/en/club#historie");
    expect(toEn("/?x=1")).toBe("/en/?x=1");
  });

  it("leaves files, data, English and external paths alone", () => {
    for (const path of ["/_astro/a.css", "/og/default.png", "/favicon.svg", "/apple-touch-icon.png",
      "/sitemap.xml", "/robots.txt", "/en/games/", "/en", "//cdn.example.com/x", "https://example.com/", "mailto:x@y.cz", "#top", "/neznamy/"]) {
      expect(toEn(path)).toBe(path);
    }
  });
});

describe("toCs", () => {
  it("maps English paths back to Czech", () => {
    expect(toCs("/en/")).toBe("/");
    expect(toCs("/en")).toBe("/");
    expect(toCs("/en/games/2013-14/")).toBe("/zapasy/2013-14/");
    expect(toCs("/en/news/reports/")).toBe("/aktuality/reporty/");
    expect(toCs("/en/chronicle/")).toBe("/kronika/");
    expect(toCs("/en/player/x/?a#b")).toBe("/hrac/x/?a#b");
    expect(toCs("/en/404/")).toBe("/404/");
    expect(toCs("/zapasy/")).toBe("/zapasy/");
  });

  it("round-trips every Czech page path", () => {
    for (const path of ["/", "/zapasy/", "/zapas/2013-12-21-hc-1988-kladno/", "/aktuality/reporty/", "/aktuality/klub/", "/kronika/",
      "/sezony/2006-07/", "/galerie/a/", "/klub/#historie", "/hrac/x/"]) {
      expect(toCs(toEn(path))).toBe(path);
    }
  });
});

describe("localeOf / pathIn", () => {
  it("reads the language from the path", () => {
    expect(localeOf("/en/")).toBe("en");
    expect(localeOf("/en")).toBe("en");
    expect(localeOf("/en/games/")).toBe("en");
    expect(localeOf("/english/")).toBe("cs");
    expect(localeOf("/")).toBe("cs");
  });

  it("gives the same page in the other language", () => {
    expect(pathIn("en", "/tabulka/")).toBe("/en/standings/");
    expect(pathIn("en", "/en/standings/")).toBe("/en/standings/");
    expect(pathIn("cs", "/en/standings/")).toBe("/tabulka/");
    expect(pathIn("cs", "/tabulka/")).toBe("/tabulka/");
  });
});

describe("seoPaths", () => {
  it("makes a translated page canonical at its own URL with both languages as alternates", () => {
    const both = [{ lang: "cs", path: "/aktuality/clanek/" }, { lang: "en", path: "/en/news/clanek/" }];
    expect(seoPaths("/aktuality/clanek/")).toEqual({ canonical: "/aktuality/clanek/", alternates: both });
    expect(seoPaths("/en/news/clanek/")).toEqual({ canonical: "/en/news/clanek/", alternates: both });
  });

  it("points both URLs of an untranslated page to the Czech one and advertises no alternates", () => {
    expect(seoPaths("/aktuality/clanek/", false)).toEqual({ canonical: "/aktuality/clanek/", alternates: [] });
    expect(seoPaths("/en/news/clanek/", false)).toEqual({ canonical: "/aktuality/clanek/", alternates: [] });
  });
});
