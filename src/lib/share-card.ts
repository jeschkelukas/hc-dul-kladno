// Link-preview card of a player profile (Facebook, WhatsApp, Messenger): 1200×630 JPEG on coal, the
// portrait on the left in a yellow frame, the crest on the right with the yellow band of the default
// preview. No text: the preview shows the page title and description itself.
import { readFileSync } from "node:fs";
import sharp from "sharp";

const W = 1200;
const H = 630;
const COAL = "#0E0E10";
const YELLOW = "#FFB60F";

const mark = readFileSync("src/assets/brand/mark.svg", "utf8");
const inner = mark.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

/** The portrait, from src/assets/ (e.g. "players/jan-braun.jpg"). */
export const shareCard = async (portrait: string): Promise<Buffer> => {
  const photoH = 500;
  const photo = await sharp(`src/assets/${portrait}`).resize({ height: photoH, kernel: "lanczos3" }).toBuffer();
  const { width: pw = 370 } = await sharp(photo).metadata();
  const left = 120, top = Math.round((H - photoH) / 2);
  const crestW = 300, crestX = 790, crestY = Math.round((H - (214 * crestW) / 232) / 2);
  const ground = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="${COAL}"/>
    <polygon points="900,0 1200,0 1200,630 680,630" fill="${YELLOW}"/>
    <rect x="${left - 8}" y="${top - 8}" width="${pw + 16}" height="${photoH + 16}" rx="14" fill="${YELLOW}"/>
    <g transform="translate(${crestX} ${crestY}) scale(${crestW / 232})">${inner}<rect x="0" y="0" width="232" height="214" fill="none" stroke="#B9B4AA" stroke-width="6"/></g>
  </svg>`;
  return sharp(Buffer.from(ground))
    .composite([{ input: photo, left, top }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
};
