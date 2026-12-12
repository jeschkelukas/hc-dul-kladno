// News articles (content collection "news"), newest first, with excerpts for cards.
import { readFileSync } from "node:fs";
import { getCollection, type CollectionEntry } from "astro:content";
import { dict, locale } from "../i18n";

export type NewsEntry = CollectionEntry<"news">;
import hiddenMedia from "../../data/manual/media-hidden.json";
const hidden = new Set<string>(hiddenMedia.hide ?? []);
/** Hidden in data/manual/media-hidden.json: automatic articles about a hidden album or video. */
export const isHiddenMedia = (url: string | undefined | null) => !!url && (hidden.has(url) || hidden.has(url.replace(/^.*[?&]v=/, "")));
export const allNews: NewsEntry[] = (await getCollection("news")).filter((n) => !isHiddenMedia(n.data.auto?.url)).sort((a, b) => b.data.date.localeCompare(a.data.date) || a.id.localeCompare(b.id));

/** Category label in the current language. */
export const CATEGORY_LABEL = new Proxy({} as Record<string, string>, { get: (_, k) => dict().news.categories[k as string] ?? String(k) });

// English versions (src/content/news-en/, same id). Without one, an English page shows the Czech
// article with the note "Available in Czech only".
export type NewsEnEntry = CollectionEntry<"newsEn">;
const english = new Map((await getCollection("newsEn")).map((e) => [e.id, e]));
export const englishOf = (id: string): NewsEnEntry | undefined => english.get(id);

/** True when the article's text already shows its cover photo (the same file as `cover:` in the
 *  front matter), so the article page leaves the cover out instead of showing the photo twice. */
export const bodyShowsCover = (entry: { filePath?: string; body?: string }): boolean => {
  if (!entry.filePath || !entry.body) return false;
  const front = readFileSync(entry.filePath, "utf8").split(/^---$/m)[1] ?? "";
  const cover = /^cover:\s*"?([^"\n]+?)"?\s*$/m.exec(front)?.[1];
  return !!cover && entry.body.includes(`](${cover})`);
};
/** Title in the current language (Czech when there is no translation). */
export const newsTitle = (n: NewsEntry): string => (locale() === "en" ? englishOf(n.id)?.data.title ?? n.data.title : n.data.title);
/** True on an English page when the article has no English version. */
export const czechOnly = (n: NewsEntry): boolean => locale() === "en" && !englishOf(n.id);

/** Plain-text excerpt from the frontmatter or the first paragraph of the body. */
export const excerptOf = (entry: NewsEntry, max = 180): string => {
  const en = locale() === "en" ? englishOf(entry.id) : undefined;
  const src = en ?? entry;
  if (src.data.excerpt) return src.data.excerpt;
  const text = (src.body ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[#>|-].*$/gm, "")
    .replace(/[*_`]/g, "")
    .split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).find((p) => p.length > 20) ?? "";
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text;
};
