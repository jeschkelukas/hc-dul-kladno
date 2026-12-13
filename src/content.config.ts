// Content collection: news articles (match reports migrated from the old website, club articles).
// A report carries `game` (slug of the game it belongs to); `topic` drives the filters on /aktuality/.
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const news = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.string(),
    topic: z.enum(["reporty", "klub"]),
    game: z.string().optional(),
    author: z.string().optional(),
    source: z.string().optional(),
    sourceUrl: z.string().optional(),
    /** The disciplinary committee's decision published in place of a report. */
    decision: z.boolean().optional(),
    /** Show the Kladenský deník clipping (November 2015) under the article. */
    clipping: z.boolean().optional(),
  }),
});

export const collections = { news };
