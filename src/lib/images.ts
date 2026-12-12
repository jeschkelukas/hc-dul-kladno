// Image registry: every image under src/assets/ is processed by astro:assets (WebP, srcset). Data
// files refer to images by their path relative to src/assets/ ("players/lukas-jeschke.jpg").
import type { ImageMetadata } from "astro";

const all = import.meta.glob<{ default: ImageMetadata }>("../assets/**/*.{webp,jpg,jpeg,png}", { eager: true });

export const assetOrNull = (path: string | null | undefined): ImageMetadata | null => (path ? all[`../assets/${path}`]?.default ?? null : null);
export const asset = (path: string): ImageMetadata => {
  const img = assetOrNull(path);
  if (!img) throw new Error(`Missing image src/assets/${path}`);
  return img;
};
