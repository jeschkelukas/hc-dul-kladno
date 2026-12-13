// One-off photo import: player portraits and the old website's photo albums from the club's local
// folder -> src/assets/ (resized to max 1600 px, EXIF-rotated, metadata stripped) and
// data/gallery/albums.json. Run after scripts/import/run.mjs (needs data/seasons and
// data/import/photo-sources.json). Run: node scripts/import/photos.mjs [clubFolder] [researchDir]
// Excluded on purpose: the private end-of-season party album (never public), transfer cards and
// game-sheet scans (personal data), videos (notes/DECISIONS.md).
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { readJson, writeJson, slugify } from "./lib.mjs";

const HD = new URL("../../../", import.meta.url).pathname;
const CLUB = process.argv[2] ?? join(HD, "Důl Kladno");
const RESEARCH = process.argv[3] ?? join(HD, "research");
const ROOT = new URL("../../", import.meta.url).pathname;
const OUT = (p) => join(ROOT, p);

const resize = async (src, dest, max = 1600, quality = 78, turn = 0) => {
  mkdirSync(join(dest, ".."), { recursive: true });
  const upright = sharp(src).rotate();
  await (turn ? sharp(await upright.toBuffer()).rotate(turn) : upright).resize({ width: max, height: max, fit: "inside", withoutEnlargement: true }).jpeg({ quality, mozjpeg: true }).toFile(dest);
};

// ---- portraits
/** Portraits stored sideways in the source (no EXIF orientation to fix them): clockwise turn in degrees. */
const PORTRAIT_TURN = { "jakub-terc": 270 };
rmSync(OUT("src/assets/players"), { recursive: true, force: true });
const photoSources = readJson(OUT("data/import/photo-sources.json"));
for (const [slug, from] of Object.entries(photoSources)) {
  const src = from.file ? OUT(from.file) : from.local ? join(CLUB, from.local) : join(RESEARCH, "archive/raw/images", from.archive);
  const local = from.local && !existsSync(src) ? join(CLUB, from.local.replace(/\.JPG$/, ".jpg")) : src;
  if (!existsSync(local)) { console.warn(`missing portrait for ${slug}: ${local}`); continue; }
  await resize(local, OUT(`src/assets/players/${slug}.jpg`), 600, 82, PORTRAIT_TURN[slug] ?? 0);
}
await resize(join(CLUB, "Fotogalerie/Hráči/FRANTA.JPG"), OUT("src/assets/players/frantisek-dykast.jpg"), 600, 82);

// ---- site images (hero, team photos)
const SITE = [
  [join(RESEARCH, "design/up/team-2012-13.jpg"), "site/team-2012-13.jpg", 2000],
  [join(RESEARCH, "design/up/action-10-0.jpg"), "site/action-obecnice.jpg", 1600],
  [join(CLUB, "Fotogalerie/team_2011-2012.JPG"), "site/team-2011-12.jpg", 1600],
];
for (const [src, dest, max] of SITE) await resize(src, OUT(`src/assets/${dest}`), max, 80);

// ---- albums
const photos = readJson(join(RESEARCH, "local/photos.json"));
const games = readdirSync(OUT("data/seasons")).filter((f) => f !== "index.json").flatMap((f) => readJson(OUT(`data/seasons/${f}`)).games);
const EXTRA = {
  "Fotogalerie/0": { title: "Závěrečné focení sezóny 2011/12", titleEn: "End-of-season team photos 2011/12" },
  "Fotogalerie/6": { title: "Trénink na 1. ploše", titleEn: "Practice on rink 1" },
  "Fotogalerie/Rozlučka se sezónou 2012-2013 (Na Čamrdě - Hřebeč)": { title: "Rozlučka se sezónou 2012/13 (Na Čamrdě, Hřebeč)", titleEn: "End-of-season party 2012/13 (Na Čamrdě, Hřebeč)", date: "2013-06-07", note: "Fotky z archivu klubu, na starém webu nebyly." },
  "Fotogalerie/2012-2013": { title: "Týmové focení 2012/13", titleEn: "Team photos 2012/13", date: "2013-02-24", note: "Fotky z archivu klubu, na starém webu nebyly." },
};
const SKIP = new Set(["Fotogalerie/Hráči"]);
// A duplicate of 2012-2013.JPG in the team-photo folder, and two private couple photos from the farewell party.
const SKIP_FILES = new Set(["Fotogalerie/2012-2013/2012-2013 – kopie.JPG", "Fotogalerie/Rozlučka se sezónou 2012-2013 (Na Čamrdě - Hřebeč)/IMG_0822.jpg", "Fotogalerie/Rozlučka se sezónou 2012-2013 (Na Čamrdě - Hřebeč)/DSC_1677.JPG"]);

const PRESS = readJson(OUT("data/gallery/press-albums.json"));
for (const d of readdirSync(OUT("src/assets/gallery"))) if (!PRESS.some((a) => a.slug === d)) rmSync(OUT(`src/assets/gallery/${d}`), { recursive: true, force: true });
const albums = [];
for (const a of photos.albums) {
  if (SKIP.has(a.folder.normalize("NFC"))) continue;
  const db = a.db_fotogalerie ?? {};
  const ex = EXTRA[a.folder.normalize("NFC")];
  const date = ex?.date ?? db.date ?? a.exif_date_range?.[0];
  const game = games.find((g) => g.date === date && g.slug);
  const title = ex?.title ?? (game ? `${game.home} – ${game.away}` : db.title);
  const slug = `${date}-${slugify(ex?.title ?? (game ? `${game.home} ${game.away}` : db.title))}`;
  const list = a.photos.filter((p) => !SKIP_FILES.has(p.path.normalize("NFC"))).sort((x, y) => (x.exif_date ?? "").localeCompare(y.exif_date ?? "") || x.path.localeCompare(y.path));
  let i = 0;
  const out = [];
  for (const p of list) {
    i += 1;
    const file = `${String(i).padStart(3, "0")}.jpg`;
    await resize(join(CLUB, p.path), OUT(`src/assets/gallery/${slug}/${file}`));
    out.push({ file });
  }
  albums.push({
    slug, title, titleEn: ex?.titleEn ?? (game ? `${game.home} – ${game.away}` : title), date,
    game: game?.slug ?? null, note: ex?.note ?? null,
    source: db.id ? "starý web hcdulkladno.cz – fotogalerie" : "archiv klubu",
    photos: out,
  });
  console.log(slug, out.length);
}
// The Kladenský deník clipping about the club's end (attached to the club's farewell post on Facebook);
// the scan is kept in src/assets/gallery/ above, since it is not in the local archive.
albums.push(...PRESS);
writeJson(OUT("data/gallery/albums.json"), albums.sort((x, y) => y.date.localeCompare(x.date)));
