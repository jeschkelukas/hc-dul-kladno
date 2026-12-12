// RSS 2.0 feed of the 30 newest articles: /aktuality/rss.xml in Czech, /en/news/rss.xml in English
// (same GET, the language comes from the URL through src/middleware.ts). Absolute links use the site
// URL (SITE_URL).
import type { APIRoute } from "astro";
import { allNews, excerptOf, newsTitle } from "../../lib/news";
import { locale, toEn } from "../../i18n";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = ({ site }) => {
  const en = locale() === "en";
  const abs = (path: string) => { const p = en ? toEn(path) : path; return site ? new URL(p, site).href : p; };
  const items = allNews.slice(0, 30).map((n) => `    <item>
      <title>${esc(newsTitle(n))}</title>
      <link>${esc(abs(`/aktuality/${n.id}/`))}</link>
      <guid isPermaLink="true">${esc(abs(`/aktuality/${n.id}/`))}</guid>
      <pubDate>${new Date(`${n.data.date}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(excerptOf(n, 300))}</description>
    </item>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${en ? "HC Lány news" : "Aktuality HC Lány"}</title>
    <link>${esc(abs("/aktuality/"))}</link>
    <description>${en ? "Game reports and news from the ice hockey club HC Lány." : "Reporty ze zápasů a zprávy z hokejového klubu HC Lány."}</description>
    <language>${en ? "en" : "cs"}</language>
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
};
