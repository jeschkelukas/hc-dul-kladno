// Main navigation (header, drawer, footer). URLs are Czech without diacritics. The home page has no
// item: the logo and name in the header lead there.
// Labels come from src/i18n (nav.<key>); hrefs are Czech paths, English pages map them (src/middleware.ts).
import { dict } from "../i18n";
type NavKey = keyof ReturnType<typeof dict>["nav"];
type NavItem = { href: string; key: NavKey; also?: string[] };
const ITEMS: NavItem[] = [
  { href: "/zapasy/", key: "zapasy", also: ["/zapas/"] },
  { href: "/tabulka/", key: "tabulka" },
  { href: "/statistiky/", key: "statistiky" },
  { href: "/sezony/", key: "sezony" },
  { href: "/soupiska/", key: "soupiska", also: ["/hrac/"] },
  { href: "/aktuality/", key: "aktuality" },
  { href: "/galerie/", key: "galerie" },
  { href: "/klub/", key: "klub" },
  { href: "/kontakt/", key: "kontakt" },
];
const withLabel = (items: NavItem[]) => items.map((i) => ({ ...i, label: dict().nav[i.key] }));
export const nav = () => withLabel(ITEMS);
export const footerNav = nav;

export const LINKS = {
  rajce: "https://hclany.rajce.idnes.cz/",
  youtube: "https://www.youtube.com/user/lomberaci/playlists",
  instagram: "https://www.instagram.com/hc.lany/",
  gamestats: "https://mini.gamestats.cz/i/bnb-cup",
  oldSite: "https://hclany.estranky.cz/",
};

/** Flip to false to remove the waving-jersey animation on the home page hero entirely. */
export const HERO_FLUTTER = true;
