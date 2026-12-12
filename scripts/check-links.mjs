// @ts-check
// Internal link checker over the built site (dist/). Runs after `astro build` (npm run build).
// Every href/src/srcset in every HTML page that points inside the site must resolve to a file in
// dist/, and a #fragment must exist as an id on the target page. External links are not fetched.
// Exits with 1 and a list of broken links if anything is wrong.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, posix, relative, sep } from "node:path";

const DIST = new URL("../dist/", import.meta.url).pathname;

/** @param {string} dir @returns {Promise<string[]>} */
const walk = async (dir) => (await Promise.all((await readdir(dir, { withFileTypes: true })).map((e) => {
  const p = join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
}))).flat();

/** @param {string} p */
const exists = async (p) => stat(p).then((s) => s, () => null);

const files = await walk(DIST);
const pages = files.filter((f) => f.endsWith(".html"));
/** @param {string} file */
const urlOf = (file) => `/${relative(DIST, file).split(sep).join("/")}`.replace(/index\.html$/, "");

/** @type {Map<string, Set<string>>} */
const idCache = new Map();
/** @param {string} file @returns {Promise<Set<string>>} */
const idsOf = async (file) => {
  const cached = idCache.get(file);
  if (cached) return cached;
  const html = await readFile(file, "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] ?? ""));
  idCache.set(file, ids);
  return ids;
};

// Resolves a site path to a file in dist/ ("/a/" → a/index.html, "/a" → a or a/index.html).
/** @param {string} path @returns {Promise<string | null>} */
const resolveFile = async (path) => {
  const clean = decodeURIComponent(path);
  const direct = join(DIST, clean);
  if (clean.endsWith("/")) return (await exists(join(direct, "index.html"))) ? join(direct, "index.html") : null;
  const s = await exists(direct);
  if (s?.isFile()) return direct;
  if (s?.isDirectory() && (await exists(join(direct, "index.html")))) return join(direct, "index.html");
  return null;
};

/** @type {string[]} */
const broken = [];
let checked = 0;
for (const page of pages) {
  const html = await readFile(page, "utf8");
  const base = urlOf(page);
  /** @type {Set<string>} */
  const refs = new Set();
  for (const m of html.matchAll(/\s(?:href|src|poster)="([^"]*)"/g)) refs.add(m[1] ?? "");
  for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) for (const part of (m[1] ?? "").split(",")) refs.add(part.trim().split(/\s+/)[0] ?? "");
  for (const raw of refs) {
    const ref = raw.replace(/&amp;/g, "&");
    if (!ref || /^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(ref)) continue;
    const [pathAndQuery = "", fragment] = ref.split("#");
    const path = pathAndQuery.split("?")[0] ?? "";
    const target = path ? (path.startsWith("/") ? path : posix.join(base.endsWith("/") ? base : posix.dirname(base), path) + (path.endsWith("/") ? "/" : "")) : base;
    checked += 1;
    const file = target === base && !path ? page : await resolveFile(target);
    if (!file) { broken.push(`${base}  →  ${ref}  (missing)`); continue; }
    if (fragment && file.endsWith(".html") && !(await idsOf(file)).has(decodeURIComponent(fragment))) broken.push(`${base}  →  ${ref}  (no id "${fragment}")`);
  }
}

if (broken.length) {
  console.error(`check-links: ${broken.length} broken internal link(s) in ${pages.length} pages:`);
  for (const b of [...new Set(broken)].slice(0, 200)) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`check-links: ${checked} internal links in ${pages.length} pages, all OK`);
