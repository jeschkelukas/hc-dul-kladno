// @ts-check
import { describe, expect, it } from "vitest";
import { sitemapEntry } from "./sitemap.mjs";

const head = (/** @type {string} */ canonical, /** @type {string[]} */ langs = []) =>
  `<title>x</title><link rel="canonical" href="https://hclany.cz${canonical}">${langs.map((l) => `<link data-keep-path rel="alternate" hreflang="${l}" href="https://hclany.cz/${l}">`).join("")}<link rel="alternate" type="application/rss+xml" href="/aktuality/rss.xml">`;

describe("sitemapEntry", () => {
  it("lists a page canonical at its own URL with its hreflang alternates", () => {
    expect(sitemapEntry("/en/news/x/", head("/en/news/x/", ["cs", "en"]))).toEqual({
      loc: "https://hclany.cz/en/news/x/",
      alternates: [{ lang: "cs", href: "https://hclany.cz/cs" }, { lang: "en", href: "https://hclany.cz/en" }],
    });
    expect(sitemapEntry("/aktuality/x/", head("/aktuality/x/"))).toEqual({ loc: "https://hclany.cz/aktuality/x/", alternates: [] });
  });

  it("skips a page whose canonical address is another page", () => {
    expect(sitemapEntry("/en/news/x/", head("/aktuality/x/"))).toBeNull();
  });

  it("skips noindex pages and pages without a canonical link", () => {
    expect(sitemapEntry("/404.html", `<meta name="robots" content="noindex">${head("/404.html")}`)).toBeNull();
    expect(sitemapEntry("/a/", "<title>a</title>")).toBeNull();
  });
});
