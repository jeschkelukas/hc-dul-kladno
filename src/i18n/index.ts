// Language of the page being rendered. src/middleware.ts runs every request inside runInLocale(), so
// components and helpers ask locale() / useI18n() instead of passing the language down as a prop.
// Texts live in cs.ts and en.ts (same keys); URLs in routes.ts.
import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync, writeFileSync } from "node:fs";
import { cs, type Dict } from "./cs";
import { en } from "./en";
import { pathIn, toCs, toEn, type Locale } from "./routes";
import { DATA_EN, DATA_EN_RULES } from "./data-en";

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

// I18N_MISSES=1 npm run build lists data texts without an English version in notes/i18n-misses.txt.
const missed = new Set<string>();
if (process.env.I18N_MISSES) process.on("exit", () => { mkdirSync("notes", { recursive: true }); writeFileSync("notes/i18n-misses.txt", [...missed].sort().join("\n") + "\n"); });

/** A text from the data in the current language (see data-en.ts); null/undefined pass through. */
export function tx<T extends string | null | undefined>(text: T): T {
  if (!text || locale() !== "en") return text;
  const hit = DATA_EN[text] ?? DATA_EN[text.trim()];
  if (hit) return hit as T;
  for (const [rx, to] of DATA_EN_RULES) {
    const m = rx.exec(text);
    if (m) return (typeof to === "string" ? to : to(...m)) as T;
  }
  if (process.env.I18N_MISSES) missed.add(text);
  return text;
}

/** "cs" on an English page when a data text has no English version (WCAG 3.1.2, language of parts). */
export const czechIfUntranslated = (text: string | null | undefined): "cs" | undefined =>
  text && locale() === "en" && tx(text) === text ? "cs" : undefined;
