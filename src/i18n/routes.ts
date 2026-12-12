// URL mapping between the Czech site (default, at /) and the English one (under /en/ with English
// slugs). Every internal link is written with its Czech path; English pages get theirs through
// toEn() (src/middleware.ts rewrites the links of every English page).
export type Locale = "cs" | "en";
export const LOCALES: Locale[] = ["cs", "en"];

/** First path segment, Czech → English. */
const SECTIONS: Record<string, string> = {
  zapasy: "games",
  zapas: "game",
  tabulka: "standings",
  statistiky: "stats",
  soupiska: "roster",
  hrac: "player",
  aktuality: "news",
  galerie: "gallery",
  klub: "club",
  sezony: "past-seasons",
  kontakt: "contact",
  soukromi: "privacy",
};
/** Further segments inside a section (news filters and pagination). */
const SEGMENTS: Record<string, string> = { reporty: "reports", klub: "club", akce: "events", strana: "page" };

const invert = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
const SECTIONS_CS = invert(SECTIONS);
const SEGMENTS_CS = invert(SEGMENTS);

/** Paths that are files or data, the same in both languages. */
const SHARED = /^\/(_astro|dokumenty|api|data|favicon|apple-touch-icon|live\.js|build\.json|sitemap|robots)/;

/** "/a/b/?x#y" → ["/a/b/", "?x#y"]: the path and its query string / fragment. */
export const splitPath = (path: string): [string, string] => {
  const i = path.search(/[?#]/);
  return i === -1 ? [path, ""] : [path.slice(0, i), path.slice(i)];
};

/** "/zapasy/2022-23/?x#y" → "/en/games/2022-23/?x#y". Non-page paths are returned unchanged. */
export function toEn(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/en/") || path === "/en" || SHARED.test(path)) return path;
  const [pathname, suffix] = splitPath(path);
  const [first, ...rest] = pathname.split("/").filter(Boolean);
  if (first === undefined) return `/en/${suffix}`;
  if (!(first in SECTIONS) && first !== "404") return path;
  const sec = first === "404" ? "404" : SECTIONS[first];
  const mapped = first === "aktuality" ? rest.map((s, i) => (i <= 1 && s in SEGMENTS ? SEGMENTS[s] : s)) : rest;
  return `/en/${[sec, ...mapped].join("/")}${pathname.endsWith("/") ? "/" : ""}${suffix}`;
}

/** "/en/games/2022-23/" → "/zapasy/2022-23/". */
export function toCs(path: string): string {
  if (!path.startsWith("/en/") && path !== "/en") return path;
  const [pathname, suffix] = splitPath(path);
  const [first, ...rest] = pathname.split("/").filter(Boolean).slice(1);
  if (first === undefined) return `/${suffix}`;
  const sec = SECTIONS_CS[first] ?? first;
  const mapped = sec === "aktuality" ? rest.map((s, i) => (i <= 1 && s in SEGMENTS_CS ? SEGMENTS_CS[s] : s)) : rest;
  return `/${[sec, ...mapped].join("/")}${pathname.endsWith("/") ? "/" : ""}${suffix}`;
}

export const localeOf = (pathname: string): Locale => (pathname === "/en" || pathname.startsWith("/en/") ? "en" : "cs");

/** The path of the same page in the given language. */
export const pathIn = (locale: Locale, path: string) => (locale === "en" ? toEn(toCs(path)) : toCs(path));

/**
 * Canonical path and hreflang alternates of a page. An untranslated page (an article without an
 * English version, shown in Czech on its English URL too) has one canonical address, the Czech one,
 * and advertises no language alternates on either URL; translated pages are canonical at their own
 * URL and list both languages.
 */
export const seoPaths = (pathname: string, translated = true): { canonical: string; alternates: { lang: Locale; path: string }[] } => {
  const csPath = toCs(pathname);
  if (!translated) return { canonical: csPath, alternates: [] };
  return { canonical: pathname, alternates: LOCALES.map((lang) => ({ lang, path: pathIn(lang, csPath) })) };
};
