// Photo albums of the old website and the club archive (data/gallery/albums.json, photos in
// src/assets/gallery/<slug>/), newest first.
import type { ImageMetadata } from "astro";
import type { Album } from "./types";
import albumsJson from "../../data/gallery/albums.json";
import { assetOrNull } from "./images";

export interface AlbumView extends Album { images: { file: string; caption?: string; image: ImageMetadata }[]; cover: ImageMetadata | null }

export const albums: AlbumView[] = (albumsJson as Album[]).map((a) => {
  const images = a.photos.flatMap((p) => {
    const image = assetOrNull(`gallery/${a.slug}/${p.file}`);
    return image ? [{ ...p, image }] : [];
  });
  return { ...a, images, cover: images[0]?.image ?? null };
}).filter((a) => a.images.length > 0).sort((a, b) => b.date.localeCompare(a.date));

export const albumOfGame = (slug: string): AlbumView | undefined => albums.find((a) => a.game === slug);
export const photoCount = albums.reduce((n, a) => n + a.images.length, 0);
