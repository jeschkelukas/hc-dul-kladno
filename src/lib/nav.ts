// Main navigation (header, menu, footer). Labels come from src/i18n (nav.<key>); hrefs are Czech
// paths, English pages map them (src/middleware.ts). The home page has no item: the crest leads there.
import { dict } from "../i18n";
type NavKey = keyof ReturnType<typeof dict>["nav"];
type NavItem = { href: string; key: NavKey; also?: string[] };
const ITEMS: NavItem[] = [
  { href: "/zapasy/", key: "zapasy", also: ["/zapas/"] },
  { href: "/tabulka/", key: "tabulka" },
  { href: "/statistiky/", key: "statistiky" },
  { href: "/soupiska/", key: "soupiska", also: ["/hrac/"] },
  { href: "/sezony/", key: "sezony" },
  { href: "/kronika/", key: "kronika" },
  { href: "/aktuality/", key: "aktuality" },
  { href: "/galerie/", key: "galerie" },
  { href: "/klub/", key: "klub", also: ["/kontakt/"] },
];
export const nav = () => ITEMS.map((i) => ({ ...i, label: dict().nav[i.key] }));

/** Cloudflare Web Analytics beacon token. Empty = no beacon (the owner adds it after creating the
 *  site in the Cloudflare dashboard; it can also come from the build env CF_BEACON_TOKEN). */
export const CF_BEACON_TOKEN: string = import.meta.env.CF_BEACON_TOKEN ?? "";
