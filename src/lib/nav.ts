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

/** Public Cloudflare Web Analytics beacon token (site "hc-dul-kladno.pages.dev" in the Cloudflare
 *  dashboard; it counts every hostname the page is served on). The build env CF_BEACON_TOKEN overrides it;
 *  an empty value disables the beacon. */
export const CF_BEACON_TOKEN: string = import.meta.env.CF_BEACON_TOKEN ?? "48ed6d881eec474487cb9bc423db3ed2";
