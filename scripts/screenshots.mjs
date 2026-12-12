// @ts-check
// Screenshots of key pages for the README and a layout check: every page at 375 px and 1440 px, light
// and dark, from the built site (dist/, run `npm run build` first). Writes the first screen of each
// page to docs/screenshots/<page>-<width>-<theme>.jpg and fails (exit 1) when any element sticks out
// past the right edge of the viewport outside a sideways scroller (horizontal page scroll).
//
//   npm run screenshots            all pages, files written
//   npm run screenshots -- --check  layout check only, no files
import { createServer } from "node:http";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const DIST = new URL("../dist/", import.meta.url).pathname;
const OUT = new URL("../docs/screenshots/", import.meta.url).pathname;
const PAGES = [
  ["home", "/"],
  ["game", "/zapas/2013-12-21-hc-1988-kladno/"],
  ["player", "/hrac/lukas-jeschke/"],
  ["stats", "/statistiky/2014-15/"],
  ["seasons", "/sezony/"],
  ["chronicle", "/kronika/"],
  ["games", "/zapasy/2013-14/"],
  ["standings", "/tabulka/2014-15/"],
  ["gallery", "/galerie/2013-12-21-hc-dul-kladno-hc-1988-kladno/"],
  ["home-en", "/en/"],
];
const WIDTHS = [375, 1440];
const THEMES = /** @type {const} */ (["light", "dark"]);
const check = process.argv.includes("--check");

/** @type {Record<string, string>} */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml" };
/** @param {string} p */
const isFile = (p) => stat(p).then((s) => s.isFile(), () => false);
/** @param {string} path */
const fileOf = async (path) => {
  const local = normalize(join(DIST, decodeURIComponent(path)));
  if (!local.startsWith(DIST)) return null;
  for (const c of [local, join(local, "index.html")]) if (await isFile(c)) return c;
  return null;
};
const server = createServer(async (req, res) => {
  const file = await fileOf(new URL(req.url ?? "/", "http://localhost").pathname);
  if (!file) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(await readFile(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(undefined)));
const address = server.address();
const base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;

// Elements whose right edge is past the viewport and that are not inside a sideways scroller.
const OVERFLOW = `(() => {
  const W = document.documentElement.clientWidth;
  const scrolls = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") return true; } return false; };
  return [...document.body.querySelectorAll("*")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && !scrolls(el); })
    .slice(0, 3).map((el) => el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\\s+/).join(".") : ""));
})()`;

if (!check) await mkdir(OUT, { recursive: true });
/** @type {string[]} */
const problems = [];
const browser = await chromium.launch();
try {
  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ colorScheme: theme, viewport: { width, height: width < 600 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
      for (const [name, path] of PAGES) {
        const page = await context.newPage();
        await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
        await page.evaluate(`document.querySelectorAll("img").forEach((i) => i.classList.add("is-loaded"))`);
        const over = /** @type {string[]} */ (await page.evaluate(OVERFLOW));
        if (over.length) problems.push(`${path} @ ${width} ${theme}: ${over.join(", ")}`);
        if (!check) await page.screenshot({ path: join(OUT, `${name}-${width}-${theme}.jpg`), type: "jpeg", quality: 82 });
        await page.close();
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (problems.length) {
  console.error(`screenshots: horizontal overflow\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`screenshots: ${PAGES.length} pages × ${WIDTHS.length} widths × ${THEMES.length} themes, no horizontal overflow${check ? "" : " → docs/screenshots/"}`);
