// News: match reports from the old website and club articles (src/content/news/), newest first.
import { getCollection, type CollectionEntry } from "astro:content";

export type NewsEntry = CollectionEntry<"news">;
export const TOPICS = ["reporty", "klub"] as const;
export type Topic = (typeof TOPICS)[number];

export const allNews = async (): Promise<NewsEntry[]> =>
  (await getCollection("news")).sort((a, b) => b.data.date.localeCompare(a.data.date) || a.id.localeCompare(b.id));

/** First paragraph of an article as plain text, cut at a word boundary. */
export const excerpt = (body: string | undefined, max = 220): string => {
  const first = (body ?? "").split(/\n\s*\n/).map((p) => p.replace(/^>\s?/, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_]/g, "").trim()).find(Boolean) ?? "";
  if (first.length <= max) return first;
  return `${first.slice(0, first.lastIndexOf(" ", max))} …`;
};
