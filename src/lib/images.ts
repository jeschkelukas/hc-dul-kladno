// Image registry: every image under src/assets/ is processed by astro:assets (WebP/AVIF, srcset).
// Data files refer to images by file name; these helpers turn names into ImageMetadata.
import type { ImageMetadata } from "astro";

const glob = (modules: Record<string, { default: ImageMetadata }>) =>
  new Map(Object.entries(modules).map(([path, mod]) => [path.split("/").pop()!, mod.default]));

const players = glob(import.meta.glob("../assets/gamestats/players/*.{webp,jpg,jpeg,png}", { eager: true }));
const logos = glob(import.meta.glob("../assets/gamestats/logos/*.{webp,jpg,jpeg,png}", { eager: true }));
const all = import.meta.glob<{ default: ImageMetadata }>("../assets/**/*.{webp,jpg,jpeg,png}", { eager: true });

export const playerPhoto = (file: string | null | undefined): ImageMetadata | null => (file ? players.get(file) ?? null : null);
export const teamLogo = (file: string | null | undefined): ImageMetadata | null => (file ? logos.get(file) ?? null : null);

/** Any asset by its path relative to src/assets/, e.g. "photos/winter-classic/nastup.jpg". */
export const asset = (path: string): ImageMetadata => {
  const mod = all[`../assets/${path}`];
  if (!mod) throw new Error(`Missing image src/assets/${path}`);
  return mod.default;
};
export const assetOrNull = (path: string | null | undefined): ImageMetadata | null => (path ? all[`../assets/${path}`]?.default ?? null : null);
/** All images in a folder of src/assets/, sorted by file name. */
export const assetsIn = (dir: string): { file: string; image: ImageMetadata }[] =>
  Object.entries(all).filter(([p]) => p.startsWith(`../assets/${dir}/`) && !p.slice(`../assets/${dir}/`.length).includes("/"))
    .sort(([a], [b]) => a.localeCompare(b)).map(([p, m]) => ({ file: p.split("/").pop()!, image: m.default }));
