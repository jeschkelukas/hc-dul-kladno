import { describe, expect, it } from "vitest";
import { langRedirect } from "./lang-redirect";

const ORIGIN = "https://hcdulkladno.cz";

describe("langRedirect", () => {
  it("sends a visitor who chose English from the bare home page to /en/ when arriving from outside", () => {
    expect(langRedirect("/", "en", "", ORIGIN)).toBe("/en/");
    expect(langRedirect("/", "en", "https://www.google.com/", ORIGIN)).toBe("/en/");
    expect(langRedirect("/", "en", "https://www.facebook.com/hcdulkladno", ORIGIN)).toBe("/en/");
  });

  it("never redirects a deep link, in either language", () => {
    for (const path of ["/zapasy/", "/statistiky/", "/hrac/jan-novak/", "/en/stats/", "/en/games/2025-26/", "/en/player/jan-novak/"]) {
      expect(langRedirect(path, "en", "", ORIGIN)).toBeNull();
      expect(langRedirect(path, "cs", "https://example.com/", ORIGIN)).toBeNull();
    }
  });

  it("keeps an explicitly opened /en/ even for a visitor who chose Czech", () => {
    expect(langRedirect("/en/", "cs", "", ORIGIN)).toBeNull();
    expect(langRedirect("/en/", "cs", "https://chat.example.com/", ORIGIN)).toBeNull();
  });

  it("does nothing without an explicit choice from the language switch", () => {
    expect(langRedirect("/", null, "", ORIGIN)).toBeNull();
    expect(langRedirect("/", "cs", "", ORIGIN)).toBeNull();
    expect(langRedirect("/", "something", "", ORIGIN)).toBeNull();
  });

  it("does nothing when the visitor came from a page of this site (e.g. the logo or the switch)", () => {
    expect(langRedirect("/", "en", "https://hcdulkladno.cz/en/news/", ORIGIN)).toBeNull();
    expect(langRedirect("/", "en", "https://hcdulkladno.cz/", ORIGIN)).toBeNull();
  });

  it("does not take a look-alike domain for this site", () => {
    expect(langRedirect("/", "en", "https://hcdulkladno.cz.example.com/", ORIGIN)).toBe("/en/");
  });
});
