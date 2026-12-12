// Photo gallery: albums downloaded from the old website (data/gallery/albums.json, photos in
// src/assets/gallery/<slug>/), albums from the club archive (data/gallery/club-archive.json), club events added by hand (data/gallery/club-events.json, e.g. a photo from the club's Instagram) and links to Rajče albums and YouTube playlists (data/gallery/external.json).
import type { ImageMetadata } from "astro";
import type { Album, ExternalAlbum, VideoItem } from "./schema";
import { isHiddenMedia } from "./news";
import { assetOrNull } from "./images";
import { fixUrl } from "./external-links.mjs";
import { byDate, isProfile, newestFirst, sortDate, videoGames } from "./gallery-sort";

const files = import.meta.glob<{ default: unknown }>("../../data/gallery/*.json", { eager: true });
const read = <T>(name: string, fallback: T): T => (files[`../../data/gallery/${name}.json`]?.default as T) ?? fallback;

export interface AlbumView extends Album {
  images: { file: string; caption?: string; image: ImageMetadata }[];
  cover: ImageMetadata | null;
}

// Albums from the old website plus photos from the club archive kept by the chairman
// (data/gallery/club-archive.json; the migration rewrites albums.json, so they live apart).
const covers = read<Record<string, string>>("covers", {});
const allAlbums = [...read<Album[]>("albums", []), ...read<Album[]>("club-archive", []), ...read<Album[]>("club-events", [])];
const toView = (a: Album): AlbumView => {
  const images = a.photos.map((p) => ({ ...p, image: assetOrNull(`gallery/${a.slug}/${p.file}`) })).filter((p): p is AlbumView["images"][number] => !!p.image);
  const chosen = covers[a.slug] ? images.find((p) => p.file === covers[a.slug]) : undefined;
  return { ...a, images, cover: (chosen ?? images[0])?.image ?? null };
};

/** The old "Trocha historie" album lives on the club page (/klub/#historie-fotky), not in the gallery;
 *  its old gallery address redirects there (public/_redirects). */
export const HISTORY_ALBUM = "trocha-historie-aneb-zacatky-nekterych-z-nas";
export const HISTORY_ANCHOR = "historie-fotky";
export const historyAlbum: AlbumView | null = (() => {
  const a = allAlbums.find((x) => x.slug === HISTORY_ALBUM);
  const view = a ? toView(a) : null;
  return view && view.images.length > 0 ? view : null;
})();

export const albums: AlbumView[] = allAlbums.filter((a) => a.slug !== HISTORY_ALBUM).map(toView)
  .filter((a) => a.images.length > 0).sort(newestFirst);

export interface ExternalView extends ExternalAlbum { image: ImageMetadata | null }
const external: ExternalView[] = read<ExternalAlbum[]>("external", []).filter((e) => !isHiddenMedia(e.url)).map((e) => ({ ...e, url: fixUrl(e.url), image: assetOrNull(e.thumbnail ? `gallery/external/${e.thumbnail}` : null) }));
const rajceSorted = external.filter((e) => e.kind === "rajce").sort(byDate);
export const rajceProfile = rajceSorted.find((e) => isProfile(e.url)) ?? null;
/** Rajče albums, newest first. */
export const rajceAlbums = rajceSorted.filter((e) => !isProfile(e.url));
const allYoutubeLists = external.filter((e) => e.kind === "youtube").sort(byDate);

/** Newest local album that also has an album on Rajče (same slug in the Rajče address, e.g.
 *  winter-classic-2026): shown at the top of the gallery as one block with links to both. */
const highlights = read<Record<string, string[]>>("highlights", {});
export const featuredAlbum: { album: AlbumView; rajce: ExternalView; previews: AlbumView["images"] } | null = (() => {
  for (const album of albums) {
    const rajce = rajceAlbums.find((e) => e.url.replace(/\/$/, "").endsWith(`/${album.slug}`));
    if (!rajce) continue;
    const picked = (highlights[album.slug] ?? []).map((f) => album.images.find((p) => p.file === f)).filter((p): p is AlbumView["images"][number] => !!p);
    const previews = picked.length ? picked : album.images.filter((p) => p.image !== album.cover).slice(0, 3);
    return { album, rajce, previews };
  }
  return null;
})();

/** Albums grouped by the top-level folders of the old website (HC Lány A, HC Lány B, …). Inside a
 *  section the newest album comes first and the folder's own photos ("úvod") last. Sections are
 *  ordered newest first too, except the team folders, which close the list in the order A, B, žáci.
 *  The featured album is left out (it is on top of the page), and so are copies of a nested album
 *  that the old website also had at the top level (same title and photos). */
const TEAM_SECTIONS = ["hc-lany-a", "hc-lany-b", "hc-lany-zaci"];
const raw = allAlbums;
const topOf = (a: Album): Album => {
  let x = a;
  for (let i = 0; i < 10 && x.parent; i += 1) x = raw.find((y) => y.slug === x.parent) ?? x;
  return x;
};
const isCopy = (a: AlbumView) => !a.parent && albums.some((b) => b !== a && b.parent && b.title === a.title && b.images.length === a.images.length);
const listed = albums.filter((a) => a.slug !== featuredAlbum?.album.slug && !isCopy(a));
const sections = raw.filter((a) => !a.parent).map((top) => {
  const own = listed.filter((a) => topOf(a).slug === top.slug);
  const intro = own.filter((a) => a.slug === top.slug);
  return { slug: top.slug, title: top.title, albums: [...own.filter((a) => a.slug !== top.slug), ...intro] };
}).filter((s) => s.albums.length > 0);
const teamRank = (slug: string) => TEAM_SECTIONS.indexOf(slug);
const newestOf = (s: { albums: Album[] }) => s.albums.map(sortDate).sort().at(-1) ?? "";
export const albumSections = [
  ...sections.filter((s) => teamRank(s.slug) < 0).sort((a, b) => newestOf(b).localeCompare(newestOf(a))),
  ...sections.filter((s) => teamRank(s.slug) >= 0).sort((a, b) => teamRank(a.slug) - teamRank(b.slug)),
];
/** Number of albums and photos listed in the sections. */
export const listedAlbums = albumSections.flatMap((s) => s.albums);

/** Latest games on video (the channel feed, data/gallery/videos.json): one card per game, never one
 *  per part, linking to the game's playlist when the club has made one, else to its first part. */
export interface VideoGameView { title: string; date: string | null; url: string; count: number; image: ImageMetadata | null }
const games = videoGames(read<VideoItem[]>("videos", []).filter((v) => !isHiddenMedia(v.url)), allYoutubeLists, 4);
export const latestVideoGames: VideoGameView[] = games.map((g) => {
  const first = g.parts[0]!;
  return {
    title: g.playlist?.title ?? g.title, date: g.date, url: g.playlist?.url ?? first.url,
    count: Math.max(g.parts.length, g.playlist?.count ?? 0),
    image: assetOrNull(first.thumbnail ? `gallery/external/${first.thumbnail}` : null) ?? g.playlist?.image ?? null,
  };
});
/** YouTube playlists, newest first; those already shown as a latest game are left out. */
const shown = new Set(games.map((g) => g.playlist?.url).filter(Boolean));
export const youtubeLists = allYoutubeLists.filter((e) => !shown.has(e.url));

/** Album about a given topic (e.g. "winter-classic-2026") for links from other pages. */
export const albumHref = (needle: string): string | null => {
  const local = albums.find((a) => a.slug.includes(needle));
  if (local) return `/galerie/${local.slug}/`;
  const remote = rajceAlbums.find((e) => e.url.includes(needle));
  return remote?.url ?? null;
};
