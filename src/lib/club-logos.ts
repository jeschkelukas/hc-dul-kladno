// Club logos for the career-outside-the-club rows (data/players/club-logos.json → src/assets/clubs/).
// A team without a logo simply shows its name.
import type { ImageMetadata } from "astro";
import logos from "../../data/players/club-logos.json";

const logoMap: Record<string, { file: string; source?: string }> = logos.logos;
const assets = import.meta.glob<{ default: ImageMetadata }>("../assets/clubs/*.{svg,png,jpg,jpeg,webp}", { eager: true });
const byFile = new Map(Object.entries(assets).map(([path, m]) => [path.split("/").at(-1) ?? path, m.default]));

export const clubLogo = (team: string): ImageMetadata | null => {
  const entry = logoMap[team];
  return entry ? byFile.get(entry.file) ?? null : null;
};

/** One file of at most 78 px wide per club (26 px shown, sharp up to 3×), height to the aspect ratio. */
export const logoSize = (logo: ImageMetadata) => {
  const width = Math.min(78, Math.round(logo.width));
  return { width, height: Math.round((width * logo.height) / logo.width) };
};
