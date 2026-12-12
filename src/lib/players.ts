// Player registry (profiles at /hrac/<slug>/). Filled from the current GameStats roster and, once
// merged, the archive (see src/lib/people.ts). Lookups go by "First Last".
import { currentPlayers } from "./current";
import { slugify } from "./format";
import { people } from "./people";

const byName = new Map<string, string>();
for (const p of people) for (const alias of p.aliases) byName.set(alias.toLowerCase(), p.slug);
for (const p of currentPlayers) if (!byName.has(p.name.toLowerCase())) byName.set(p.name.toLowerCase(), slugify(p.name));

/** Profile URL of a player by "First Last" (or a known alias), or null when there is no profile. */
export const playerHref = (name: string | null | undefined): string | null => {
  if (!name) return null;
  const slug = byName.get(name.trim().toLowerCase());
  return slug ? `/hrac/${slug}/` : null;
};

/** The confirmed spelling of a player's name (old tables have typos and variants), or the name as written. */
export const playerName = (name: string): string => {
  const slug = byName.get(name.trim().toLowerCase());
  return (slug && people.find((p) => p.slug === slug)?.name) || name;
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+(ml|st)\.$/, "");

/**
 * Profile URL for a name as the club writes it in reports – usually the surname only ("Chýský"),
 * sometimes "Chýský ml." or the full name. Resolved among players of that season; null unless
 * exactly one player fits (never guess between two people with the same surname).
 */
export const reportPlayerHref = (written: string, seasonId: string): string | null => {
  const direct = playerHref(written);
  if (direct) return direct;
  const key = fold(written.trim());
  const suffix = /\b(ml|st)\.$/i.exec(written.trim())?.[1]?.toLowerCase();
  const inSeason = people.filter((p) => p.career.some((c) => c.seasonId === seasonId) || (p.gsName && seasonId === "2026-27"));
  const hits = inSeason.filter((p) => {
    const last = fold(p.name.split(" ").filter((w) => !/^(ml|st)\.$/i.test(w)).at(-1) ?? "");
    if (last !== key.split(" ").at(-1)) return false;
    return !suffix || p.name.toLowerCase().endsWith(`${suffix}.`);
  });
  return hits.length === 1 ? `/hrac/${hits[0]!.slug}/` : null;
};
