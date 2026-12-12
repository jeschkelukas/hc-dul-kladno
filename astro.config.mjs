// @ts-check
import { copyFile } from "node:fs/promises";
import { defineConfig } from "astro/config";

// Static output only: the site is deployable to Cloudflare Pages (or any static host) as-is.
export default defineConfig({
  // Canonical URLs, hreflang alternates, the sitemap and RSS. SITE_URL overrides it (e.g. for a
  // preview deployment); www.hclany.cz and http:// redirect here.
  site: process.env.SITE_URL || "https://hclany.cz",
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
  image: { responsiveStyles: false },
  // Czech at /, English under /en/ with English slugs (/en/games/, /en/standings/…). The routes
  // are twins of the Czech pages (scripts/i18n-routes.mjs), the URL mapping is in src/i18n/routes.ts.
  i18n: { locales: ["cs", "en"], defaultLocale: "cs", routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false } },
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
  integrations: [
    {
      // Cloudflare Pages answers a missing URL with the nearest 404.html up the path. Astro writes the
      // English 404 page to en/404/index.html, so without this copy /en/… would get the Czech one.
      name: "english-404",
      hooks: { "astro:build:done": async ({ dir }) => { await copyFile(new URL("en/404/index.html", dir), new URL("en/404.html", dir)); } },
    },
  ],
});
