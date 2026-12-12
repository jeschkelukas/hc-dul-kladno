// Language of the page being rendered. src/middleware.ts runs every request inside runInLocale(), so
// components and helpers ask locale() / useI18n() instead of passing the language down as a prop.
// Texts live in cs.ts and en.ts (same keys); URLs in routes.ts. Data texts that differ by language
// are { cs, en } pairs in the data files (L() in src/lib/data.ts).
import { AsyncLocalStorage } from "node:async_hooks";
import { cs, type Dict } from "./cs";
import { en } from "./en";
import { pathIn, toCs, toEn, type Locale } from "./routes";

export type { Locale, Dict };
export { toCs, toEn, pathIn };

const store = new AsyncLocalStorage<Locale>();
export const runInLocale = <T>(locale: Locale, fn: () => T): T => store.run(locale, fn);
export const locale = (): Locale => store.getStore() ?? "cs";
export const dict = (l: Locale = locale()): Dict => (l === "en" ? en : cs);

/** Everything a component needs: the language, its texts and Intl formats. */
export function useI18n() {
  const l = locale();
  return { locale: l, t: dict(l), intl: l === "en" ? "en-GB" : "cs-CZ", href: (csPath: string) => (l === "en" ? toEn(csPath) : csPath) };
}
