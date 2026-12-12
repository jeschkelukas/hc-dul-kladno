// Tiny, safe markdown renderer for short texts stored in JSON (season intros, tournament notes,
// club texts). Escapes HTML first; supports paragraphs, line breaks, headings, lists, **bold**,
// *italic* and [links](url). Long articles go through Astro's own markdown pipeline instead.
import { fixUrl, isUnlinked } from "./external-links.mjs";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const inline = (s: string) => esc(s)
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text: string, raw: string) => {
    if (isUnlinked(raw)) return text;
    const url = fixUrl(raw);
    const safe = /^(https?:|mailto:|tel:|\/|#)/i.test(url) ? url : "#";
    const ext = /^https?:/i.test(safe) ? ' target="_blank" rel="noopener"' : "";
    return `<a href="${safe}"${ext}>${text}</a>`;
  })
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");

const block = (text: string): string => {
  const lines = text.split("\n");
  // A heading is the first line of a block; the lines right under it (no blank line between, as in
  // data/club/soukromi.md) are a block of their own.
  const [, hashes, heading] = /^(#{2,4})\s+(.*)$/.exec(lines[0] ?? "") ?? [];
  if (hashes && heading !== undefined) {
    const h = `<h${hashes.length}>${inline(heading)}</h${hashes.length}>`;
    return lines.length === 1 ? h : `${h}\n${block(lines.slice(1).join("\n"))}`;
  }
  if (lines.every((l) => /^\s*[-*]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
  if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\s*\d+\.\s+/, ""))}</li>`).join("")}</ol>`;
  return `<p>${lines.map(inline).join("<br>")}</p>`;
};

export const marked = (md: string | null | undefined): string => {
  if (!md) return "";
  return md.trim().split(/\n{2,}/).map(block).join("\n");
};

/**
 * The alt text of the first image in a markdown body, shortened to `max` characters. A description
 * for articles that are only a poster (e.g. „Sběr železného šrotu“), whose text lives in the alt.
 */
export const firstImageAlt = (body: string | null | undefined, max = 160): string => {
  const alt = /!\[([^\]]+)\]\([^)]*\)/.exec(body ?? "")?.[1]?.replace(/\s+/g, " ").trim() ?? "";
  return alt.length > max ? `${alt.slice(0, max).replace(/\s+\S*$/, "")}…` : alt;
};
