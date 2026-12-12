// @ts-check
// Sitemap entry of one built page, read from the canonical and hreflang links in its <head>
// (written by BaseLayout). Used by scripts/sitemap.mjs.

/** @param {string} tag @param {string} name */
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/**
 * The page's sitemap entry, or null when it does not belong in the sitemap: a noindex page, a page
 * without a canonical link, or one whose canonical address is another page (the English URL of an
 * article without an English version is canonical at the Czech URL, which is listed instead).
 * @param {string} path the page's own URL path ("/en/news/x/")
 * @param {string} head the page's <head> HTML
 * @returns {{ loc: string, alternates: { lang: string, href: string }[] } | null}
 */
export const sitemapEntry = (path, head) => {
  if (/<meta[^>]+name="robots"[^>]+noindex/.test(head)) return null;
  const links = head.match(/<link\b[^>]*>/g) ?? [];
  const canonical = links.map((l) => (attr(l, "rel") === "canonical" ? attr(l, "href") : undefined)).find(Boolean);
  if (!canonical || decodeURIComponent(new URL(canonical).pathname) !== decodeURIComponent(path)) return null;
  const alternates = links.flatMap((l) => {
    const lang = attr(l, "hreflang");
    return attr(l, "rel") === "alternate" && lang ? [{ lang, href: attr(l, "href") ?? "" }] : [];
  });
  return { loc: canonical, alternates };
};
