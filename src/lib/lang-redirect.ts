// Language preference on entry. The language switch stores the visitor's explicit choice
// (localStorage "dk-lang"); an explicit URL always wins over it. The only page that is not an
// explicit choice of language is the bare domain (hcdulkladno.cz = the Czech home page, where typed
// addresses, bookmarks of the domain and search results land), so a visitor who chose English is
// sent from there to /en/ when they arrive from outside the site. Nothing else is redirected: not
// /en/ (whoever opens it asked for English), and never a deep link in either language.
// BaseLayout inlines this function into the <head> (it runs before first paint), so it stays plain:
// no imports, no closures.

/** The path to replace the current one with, or null to stay. */
export function langRedirect(path: string, pref: string | null, referrer: string, origin: string): string | null {
  if (pref !== "en" || path !== "/") return null;
  if (referrer && referrer.indexOf(origin + "/") === 0) return null;
  return "/en/";
}
