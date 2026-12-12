// @ts-check
// Accessibility check of the built site (dist/): axe-core in headless Chromium (Playwright) against
// a representative set of pages, in Czech and English, in light and dark mode, WCAG 2.1 A and AA rules.
// Run after `npm run build`: `npm run test:a11y` (CI does the same). Exits with 1 and a summary
// (rule, page, element) on any violation.
//
//   npm run test:a11y                       all pages
//   npm run test:a11y -- /zapasy/ /en/      only these paths (all modes)
//
// The pages are served from dist/ by a tiny static server that answers like Cloudflare Pages
// (directory → index.html, a missing URL → the nearest 404.html with status 404). Pages with one
// item of many (a player, a match, an article, an album, an archive season) take the first one linked
// from their list page, so the set follows the data without hard-coded slugs.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// The theme switch (ThemeSwitch.astro) defaults to "system", which follows prefers-color-scheme;
// an explicit choice is stored as localStorage "dk-theme" and set as data-theme before first paint.
// tokens.css and the components repeat the dark colours for both, so both dark paths are checked.
/** @type {{ name: string, colorScheme: "light" | "dark", theme?: "dark" }[]} */
const MODES = [
  { name: "light", colorScheme: "light" },
  { name: "dark", colorScheme: "dark" },
  { name: "dark chosen", colorScheme: "light", theme: "dark" },
];
const CONCURRENCY = 4;
// Resolves when every finite animation/transition on the page has finished (at most 3 s).
const SETTLE = `Promise.race([
  Promise.all(document.getAnimations()
    .filter((a) => a.effect && a.effect.getComputedTiming().endTime !== Infinity)
    .map((a) => a.finished.catch(() => undefined))),
  new Promise((ok) => setTimeout(ok, 3000)),
])`;

/** @type {Record<string, string>} */
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".xml": "application/xml", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".pdf": "application/pdf", ".txt": "text/plain",
};

/** @param {string} p */
const isFile = (p) => stat(p).then((s) => s.isFile(), () => false);

/** Site path → file in dist/, or null. @param {string} path */
const fileOf = async (path) => {
  const local = normalize(join(DIST, decodeURIComponent(path)));
  if (!local.startsWith(DIST)) return null;
  for (const candidate of [local, join(local, "index.html")]) if (await isFile(candidate)) return candidate;
  return null;
};

/** The HTML of a built page. @param {string} path */
const htmlOf = async (path) => {
  const file = await fileOf(path);
  if (!file) throw new Error(`${path} is not in dist/ – run npm run build first`);
  return readFile(file, "utf8");
};

/** First item linked from a list page, e.g. the newest article on /aktuality/. @param {string} list @param {string} section @param {string[]} [skip] */
const firstItem = async (list, section, skip = []) => {
  for (const m of (await htmlOf(list)).matchAll(/\shref="(\/[^"#?]*)"/g)) {
    const href = m[1] ?? "";
    const slug = href.startsWith(section) && href.endsWith("/") ? href.slice(section.length, -1) : "";
    if (slug && !slug.includes("/") && !skip.includes(slug)) return href;
  }
  throw new Error(`no ${section}… link on ${list}`);
};

// The same set in both languages; the English items are picked from the English lists, because not
// every Czech item (an article) has an English version.
const czech = [
  "/", "/zapasy/", "/zapasy/2012-13/", "/tabulka/", "/statistiky/", "/statistiky/2014-15/", "/soupiska/", "/soupiska/2013-14/",
  await firstItem("/soupiska/", "/hrac/"), "/hrac/lukas-jeschke/",
  await firstItem("/zapasy/", "/zapas/"), "/zapas/2013-12-21-hc-1988-kladno/",
  "/aktuality/",
  await firstItem("/aktuality/", "/aktuality/", ["klub", "reporty"]),
  "/galerie/",
  await firstItem("/galerie/", "/galerie/"),
  "/kronika/", "/klub/", "/kontakt/", "/soukromi/", "/sezony/", "/sezony/1994-95/",
  await firstItem("/sezony/", "/sezony/"),
];
const english = [
  "/en/", "/en/games/", "/en/standings/", "/en/stats/", "/en/roster/",
  await firstItem("/en/roster/", "/en/player/"),
  await firstItem("/en/games/", "/en/game/"),
  "/en/news/",
  await firstItem("/en/news/", "/en/news/", ["club", "reports"]),
  "/en/gallery/",
  await firstItem("/en/gallery/", "/en/gallery/"),
  "/en/chronicle/", "/en/club/", "/en/contact/", "/en/privacy/", "/en/seasons/",
  await firstItem("/en/seasons/", "/en/seasons/"),
];
// A renamed route must not silently turn into a check of the 404 page.
await Promise.all([...czech, ...english].map(htmlOf));
const allPages = [
  ...czech,
  ...english,
  // Any missing URL: Cloudflare Pages answers with the nearest 404.html (Czech, or English under /en/).
  "/neexistujici-stranka/", "/en/missing-page/",
];
const only = process.argv.slice(2);
const pages = only.length > 0 ? only : allPages;

const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  const file = await fileOf(path);
  const notFound = file ? null : (await fileOf(path.startsWith("/en/") ? "/en/404.html" : "/404.html"));
  const body = file ?? notFound;
  if (!body) { res.writeHead(404).end(); return; }
  res.writeHead(file ? 200 : 404, { "content-type": TYPES[extname(body)] ?? "application/octet-stream" });
  res.end(await readFile(body));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(undefined)));
const address = server.address();
const base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;

/** @typedef {{ rule: string, impact: string, help: string, helpUrl: string, page: string, mode: string, targets: string[] }} Finding */
/** @type {Finding[]} */
const findings = [];
/** @type {string[]} */
const errors = [];

const started = Date.now();
const browser = await chromium.launch();
try {
  for (const { name: mode, colorScheme, theme } of MODES) {
    const context = await browser.newContext({ colorScheme, viewport: { width: 1280, height: 900 } });
    if (theme) await context.addInitScript(`localStorage.setItem("dk-theme", ${JSON.stringify(theme)})`);
    const queue = [...pages];
    const worker = async () => {
      for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
        const page = await context.newPage();
        try {
          // "networkidle", not "load": lazy photos near the viewport keep loading after the load event,
          // and a photo that arrives while axe runs is measured mid fade-in, on its placeholder (a false
          // contrast failure that came and went with the timing of parallel pages).
          await page.goto(base + path, { waitUntil: "networkidle" });
          // Let entry transitions (image fade-in and the like) finish, so colours are final. A string,
          // because it runs in the page (DOM types) and this file is type-checked for Node.
          await page.evaluate(SETTLE);
          const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
          for (const v of result.violations) {
            findings.push({
              rule: v.id, impact: v.impact ?? "", help: v.help, helpUrl: v.helpUrl, page: path, mode,
              targets: v.nodes.map((n) => n.target.map(String).join(" ")),
            });
          }
        } catch (e) {
          errors.push(`${path} (${mode}): ${e instanceof Error ? e.message : String(e)}`);
        } finally {
          await page.close();
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
const checked = `${pages.length} pages × ${MODES.length} modes`;
if (findings.length === 0 && errors.length === 0) {
  console.log(`a11y: no WCAG 2.1 A/AA violations (${checked}, ${seconds} s)`);
  process.exit(0);
}

/** @type {Map<string, Finding[]>} */
const byRule = new Map();
for (const f of findings) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
for (const [rule, list] of byRule) {
  const first = list[0];
  if (!first) continue;
  console.error(`\n✗ ${rule} [${first.impact}] ${first.help}\n  ${first.helpUrl}`);
  for (const f of list) {
    console.error(`  ${f.page} (${f.mode}) – ${f.targets.length} element(s)`);
    for (const t of f.targets.slice(0, 5)) console.error(`      ${t}`);
    if (f.targets.length > 5) console.error(`      … and ${f.targets.length - 5} more`);
  }
}
for (const e of errors) console.error(`\n✗ could not check ${e}`);
console.error(`\na11y: ${byRule.size} rule(s) violated on ${new Set(findings.map((f) => f.page)).size} page(s), ${errors.length} page error(s) (${checked}, ${seconds} s)`);
process.exit(1);
