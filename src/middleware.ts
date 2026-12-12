// Every request renders inside runInLocale() (Czech at /, English under /en/), so components pick
// their texts without props. English pages are rendered by the same components as the Czech ones,
// which write their links with Czech paths: every internal link of an English page is mapped to its
// English URL here (src/i18n/routes.ts). Links marked data-keep-path (the language switch) stay.
import { defineMiddleware } from "astro:middleware";
import { runInLocale } from "./i18n";
import { localeOf, toEn } from "./i18n/routes";

const ATTR = /(<(?:a|link|form)\b[^>]*?\s(?:href|action)=")(\/[^"]*)"/g;

export const onRequest = defineMiddleware((ctx, next) => {
  const locale = localeOf(ctx.url.pathname);
  return runInLocale(locale, async () => {
    const res = await next();
    if (locale !== "en" || !res.headers.get("content-type")?.includes("text/html")) return res;
    const html = await res.text();
    const out = html.replace(ATTR, (all, head: string, path: string) => (/data-keep-path/.test(head) ? all : `${head}${toEn(path)}"`));
    return new Response(out, { status: res.status, headers: res.headers });
  });
});
