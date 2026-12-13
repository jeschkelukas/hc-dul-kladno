// Helpers of the one-off import from the research folders (scripts/import/run.mjs). Not type-checked
// (like hc-lany-web's migration): it ran to create data/, and stays for reference and re-runs.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const writeJson = (path, data) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
};

export const slugify = (s) =>
  String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();

/** "3:6" -> [3, 6] */
export const pair = (s) => {
  const m = /^\s*(\d+)\s*:\s*(\d+)/.exec(String(s ?? ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
};

export const seasonId = (label) => label.replace("/", "-");
export const seasonLabel = (id) => id.replace("-", "/");

// ---------------------------------------------------------------- team names
// One display name per club, whatever spelling a source used. HC Důl Kladno is `TEAM`.
export const TEAM = "HC Důl Kladno";
const TEAMS = [
  [TEAM, ["HC Důl Kladno", "Důl Kladno", "HC Důl", "HC DŮL KLADNO", "Kladno"]],
  ["HC Lány", ["Lány", "HC Lány"]],
  ["SK Velc Žilina", ["Velc Žilina", "Žilina", "SK Velc Žilina", "SK VELC Žilina"]],
  ["SK Černošice B", ["Černošice B", "SK Černošice B", "HC Černošice B"]],
  ["SK Černošice J", ["Černošice J", "SK Černošice J"]],
  ["TJ Sokol Solopisky", ["Solopisky", "Sokol Solopisky", "Sokol Solopysky", "TJ Sokol Solopisky", "TJ Sokol Solopysky"]],
  ["HT Mníšek pod Brdy", ["HT Mníšek", "Mníšek", "Sokol Mníšek", "TJ Mníšek", "TJ Sokol Mníšek", "HC Mníšek", "HT Mníšek p/Brdy", "HT Mníšek pod Brdy"]],
  ["HC Dobřichovice", ["Dobřichovice", "HC Dobřichovice"]],
  ["TJ Sokol Cerhovice", ["Cerhovice", "Sokol Cerhovice", "TJ Sokol Cerhovice"]],
  ["HC Cvočkaři Hořovice", ["Hořovice", "HC Cvočkaři Hořovice", "HC Cvočkaři Hořovice B", "Hořovice B"]],
  ["TJ Slavoj Obecnice", ["Obecnice", "Slavoj Obecnice", "TJ Slavoj Obecnice"]],
  ["HC 1988 Kladno", ["Kladno 88", "KLADNO 88", "KLADNO 88 (HC 1988 Kladno)", "HC 1988 Kladno", "HC Kladno 1988"]],
  ["SK Viktorie 1935 Nové Strašecí", ["Nové Strašecí", "V. Nové Strašecí", "N. Strašecí", "SK Viktorie 1935 N. Strašecí", "SK Viktorie 1935 Nové Strašecí"]],
  ["HK Příbram 99", ["Příbram 99", "HK Příbram 99", "Příbram"]],
  ["HC SKI Čnes", ["SKI Čnes", "HC SKI Čnes"]],
  ["HC Eternal", ["Eternal", "HC Eternal"]],
  ["HC Spartak Žebrák", ["Žebrák", "Spartak TOS Žebrák", "Sp.TOS Žebrák", "HC Spartak Žebrák", "TJ Spartak Žebrák"]],
];
const TEAM_MAP = new Map(TEAMS.flatMap(([name, variants]) => variants.map((v) => [norm(v), name])));
export const teamName = (raw) => TEAM_MAP.get(norm(raw)) ?? String(raw).trim();
export const isOurs = (raw) => teamName(raw) === TEAM;

// ---------------------------------------------------------------- sources
// Public source labels (no internal file paths). `url` only for public pages.
export const SRC = {
  db: { label: "databáze starého webu hcdulkladno.cz (záloha klubu)", labelEn: "database of the old hcdulkladno.cz website (club backup)" },
  sheets: { label: "zápisy o utkání (skeny v archivu klubu)", labelEn: "official game sheets (scans in the club archive)" },
  oldWeb: (url) => ({ label: "starý web hcdulkladno.cz (Wayback Machine)", labelEn: "old hcdulkladno.cz website (Wayback Machine)", url }),
  vysledky: (url) => ({ label: "vysledky.com", labelEn: "vysledky.com", url }),
  hclany: (url) => ({ label: "web HC Lány", labelEn: "HC Lány website", url }),
  hclanyArchive: (seasonId) => ({ label: "hclany.cz (archiv HC Lány)", labelEn: "hclany.cz (HC Lány club archive)", url: `https://hclany.cz/sezony/${seasonId}/` }),
  wiki: { label: "Wikipedie", labelEn: "Wikipedia (Czech)", url: "https://cs.wikipedia.org/wiki/HC_D%C5%AFl_Kladno" },
  zebrak: { label: "hokejzebrak.cz – historie klubu", labelEn: "hokejzebrak.cz – club history", url: "https://hokejzebrak.cz/historie-klubu/" },
  about: { label: "starý web hcdulkladno.cz – O týmu", labelEn: "old hcdulkladno.cz website – About the team", url: "https://web.archive.org/web/20140912213114/http://hcdulkladno.cz/homepage/about" },
  facebook: { label: "Facebook HC DŮL KLADNO, 11. 8. 2016", labelEn: "HC DŮL KLADNO on Facebook, 11 Aug 2016", url: "https://www.facebook.com/photo/?fbid=10154395446450489&set=a.598068971653933" },
  denik2015: { label: "Kladenský deník, listopad 2015 (výstřižek v příspěvku klubu na Facebooku)", labelEn: "Kladenský deník, November 2015 (clipping in the club's Facebook post)", url: "https://www.facebook.com/photo/?fbid=10154395446450489&set=a.598068971653933" },
};
export const vysledkyUrl = (url) => (url && /vysledky\.com/.test(url) ? SRC.vysledky(url) : null);
export const sourceOf = (s) => {
  if (!s) return null;
  if (typeof s === "object") return s;
  if (/vysledky\.com/.test(s)) return SRC.vysledky(s);
  if (/hclany\.estranky\.cz/.test(s)) return SRC.hclany(s);
  if (/web\.archive\.org\/.*hcdulkladno/.test(s)) return SRC.oldWeb(s);
  if (/wikipedia/.test(s)) return SRC.wiki;
  if (/hokejzebrak/.test(s)) return SRC.zebrak;
  if (/amhl\.estranky\.cz/.test(s)) return { label: "AMHL Slaný (amhl.estranky.cz)", labelEn: "AMHL Slaný (amhl.estranky.cz)", url: s };
  if (/^https?:/.test(s)) return { label: new URL(s).hostname.replace(/^www\./, ""), labelEn: new URL(s).hostname.replace(/^www\./, ""), url: s };
  return null;
};
export const uniqSources = (list) => {
  const seen = new Set();
  return list.filter(Boolean).filter((s) => {
    const k = `${s.label}|${s.url ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

// ---------------------------------------------------------------- report text
const ENTITIES = { nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", ndash: "–", mdash: "—", hellip: "…" };
export const htmlToParagraphs = (html) =>
  String(html ?? "")
    .replace(/<p\s*\/>/gi, "</p><p>")
    .split(/<\/p>/i)
    .map((p) => p.replace(/<[^>]+>/g, "").replace(/&(#\d+|\w+);/g, (m, e) => (e[0] === "#" ? String.fromCodePoint(Number(e.slice(1))) : ENTITIES[e] ?? m)))
    .map((p) => p.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim())
    .filter(Boolean);
