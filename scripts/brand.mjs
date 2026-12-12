// @ts-check
// npm run brand — renders the favicons, the Apple touch icon and the default link-preview image from
// the crest (src/assets/brand/mark.svg) into public/. Run after changing the crest; the output is
// committed. The crest gets a light outline where it sits on coal (dark tab bars, the OG image).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const mark = readFileSync("src/assets/brand/mark.svg", "utf8");
const inner = mark.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
/** Crest at (x, y) with width w; `ring` draws the light outline. */
const crest = (x = 0, y = 0, w = 232, ring = false) =>
  `<g transform="translate(${x} ${y}) scale(${w / 232})">${inner}${ring ? '<rect x="0" y="0" width="232" height="214" fill="none" stroke="#B9B4AA" stroke-width="6"/>' : ""}</g>`;
/** @param {number} w @param {number} h @param {string} body */
const svg = (w, h, body, bg = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg}${body}</svg>`;

// favicon.svg: the crest on a transparent square (light tab bars), outlined for dark ones.
writeFileSync("public/favicon.svg", svg(240, 240, `<style>@media (prefers-color-scheme: dark){.r{stroke:#B9B4AA}}</style>${crest(4, 13, 232)}<rect class="r" x="4" y="13" width="232" height="214" fill="none" stroke="transparent" stroke-width="6"/>`));
await sharp(Buffer.from(svg(64, 64, crest(2, 4.5, 60)))).png().toFile("public/favicon.png");
await sharp(Buffer.from(svg(64, 64, crest(2, 4.5, 60, true)))).png().toFile("public/favicon-dark.png");
// Apple touch icon: crest on coal with padding (iOS fills transparency with black anyway).
await sharp(Buffer.from(svg(180, 180, crest(26, 30, 128, true), '<rect width="180" height="180" fill="#0E0E10"/>'))).png().toFile("public/apple-touch-icon.png");
// Default link preview: coal ground, the crest, a 50° yellow band.
mkdirSync("public/og", { recursive: true });
const og = svg(1200, 630, `<polygon points="760,0 1200,0 1200,630 520,630" fill="#FFB60F"/>${crest(390, 135, 420, true)}`, '<rect width="1200" height="630" fill="#0E0E10"/>');
await sharp(Buffer.from(og)).png().toFile("public/og/default.png");
console.log("brand: favicon.svg, favicon.png, favicon-dark.png, apple-touch-icon.png, og/default.png");
