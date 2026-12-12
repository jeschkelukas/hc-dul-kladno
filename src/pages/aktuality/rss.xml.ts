// RSS 2.0 feed of all articles at /aktuality/rss.xml. The articles are in Czech, so there is one
// Czech feed (English pages link to it too). Absolute links use the site URL (SITE_URL).
import type { APIRoute } from "astro";
import { allNews, excerpt } from "../../lib/news";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = async ({ site }) => {
  const abs = (path: string) => (site ? new URL(path, site).href : path);
  const items = (await allNews()).map((n) => `    <item>
      <title>${esc(n.data.title)}</title>
      <link>${esc(abs(`/aktuality/${n.id}/`))}</link>
      <guid isPermaLink="true">${esc(abs(`/aktuality/${n.id}/`))}</guid>
      <pubDate>${new Date(`${n.data.date}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(excerpt(n.body, 300))}</description>
    </item>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Aktuality HC Důl Kladno</title>
    <link>${esc(abs("/aktuality/"))}</link>
    <description>Reportáže ze zápasů a zprávy hokejového klubu HC Důl Kladno (1994–2016).</description>
    <language>cs</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
