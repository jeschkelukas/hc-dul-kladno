// Content collections: news articles (migrated from the old website, new ones written by hand).
// Frontmatter follows NewsFrontmatter in src/lib/schema.ts.
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const pair = z.tuple([z.number(), z.number()]);

/** Article created by scripts/media/update.mjs for a new Rajče album or YouTube video. */
const auto = z.object({ kind: z.enum(["rajce", "youtube"]), url: z.string() });

const news = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    date: z.coerce.string(),
    category: z.enum(["hc-lany", "bnb-cup", "klub", "ostatni"]).default("hc-lany"),
    sourceUrl: z.string().optional(),
    cover: image().optional(),
    coverAlt: z.string().optional(),
    excerpt: z.string().optional(),
    /** Slug of the game this article belongs to (new articles); migrated reports are matched automatically. */
    match: z.string().optional(),
    /** Filter on /aktuality/ when it is not derived from the title (reporty, klub, akce). */
    topic: z.enum(["reporty", "klub", "akce"]).optional(),
    auto: auto.optional(),
    report: z.object({
      matchDate: z.string().nullable().optional(),
      opponent: z.string(),
      score: pair,
      periods: z.array(pair).nullable().optional(),
      penalties: pair.nullable().optional(),
      goals: z.array(z.object({ scorer: z.string(), assists: z.array(z.string()).default([]) })).default([]),
      raw: z.array(z.string()).default([]),
    }).optional(),
  }),
});

// English versions of news articles: same file name (id) as the Czech article in src/content/news/.
// Articles without an English file are shown in English with a note "Available in Czech only".
const newsEn = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news-en" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    date: z.coerce.string().optional(),
    cover: image().optional(),
    coverAlt: z.string().optional(),
    excerpt: z.string().optional(),
    auto: auto.optional(),
  }),
});

export const collections = { news, newsEn };
