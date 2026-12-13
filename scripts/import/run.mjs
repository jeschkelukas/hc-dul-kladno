// One-off import: research folders (local DB dumps + game sheets, web.archive.org copy of the old
// website, public results sites, HC Lány data) -> data/ (seasons, games, players, club) and
// src/content/news/ (match reports). Run: node scripts/import/run.mjs [researchDir]
// Photos are copied by scripts/import/photos.mjs. Warnings and conflicts go to notes/import-report.md
// (git-ignored). Privacy: no birth dates, weights, contacts or anything from research/local/private/.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SRC, TEAM, htmlToParagraphs, isOurs, norm, pair, readJson, seasonId, seasonLabel, slugify, sourceOf, teamName, uniqSources, writeJson } from "./lib.mjs";

const RESEARCH = process.argv[2] ?? new URL("../../../research/", import.meta.url).pathname;
const ROOT = new URL("../../", import.meta.url).pathname;
const R = (p) => join(RESEARCH, p);
const OUT = (p) => join(ROOT, p);
const report = [];
const warn = (msg) => { report.push(`- ${msg}`); };

const local = {
  seasons: readJson(R("local/seasons.json")).seasons,
  players: readJson(R("local/players.json")).people,
  articles: readJson(R("local/articles.json")).articles,
  sheets: readJson(R("local/game-sheets.json")),
};
const archive = {
  seasons: readJson(R("archive/seasons.json")).seasons,
  articles: readJson(R("archive/articles.json")).articles,
  club: readJson(R("archive/club.json")),
};
const external = readJson(R("external/sources.json"));
const overlap = readJson(R("external/lany-overlap.json"));
const extSeason = (label) => external.seasons.find((s) => s.season === label);

// ================================================================== players
/** @type {Map<string, any>} */
const players = new Map();
const nameIndex = new Map();
const index = (slug, ...names) => { for (const n of names) if (n) nameIndex.set(norm(n), slug); };
const STICK = { L: "L", P: "R", R: "R" };
const POS = { G: "G", D: "D", F: "F", "Brankáři": "G", "Obránci": "D", "Útočníci": "F" };

for (const p of local.players) {
  if (!p.db_hrac_id) continue; // club people and sheet-only names are handled below
  players.set(p.id, {
    slug: p.id, dbId: p.db_hrac_id, first: p.first_name, last: p.last_name, nickname: p.nickname ?? null,
    position: POS[p.position] ?? null, stick: STICK[p.stick] ?? null, heightCm: null, heightSource: null, birthYear: null,
    photo: `players/${p.id}.jpg`, photoFrom: { local: `Fotogalerie/Hráči/${p.db_hrac_id}.JPG` },
    roles: (p.roles ?? []).filter((r) => r !== "player"), sheetOnly: false, captaincy: p.captain ? "C" : p.assistant_captain ? "A" : null,
    localHeight: p.height_cm ?? null,
  });
  index(p.id, `${p.last_name} ${p.first_name}`, `${p.first_name} ${p.last_name}`);
}
index("marek-hoffmann", "Hoffman Marek", "Marek Hoffman");

// Players only the archive knows (2014/15) and the published roster details (nickname, height,
// birth year – the old website showed them publicly; never the full date or the weight).
const rosterHtml = ["20140912204605_hcdulkladno.cz_roster_.html", "20150209063545_hcdulkladno.cz_roster_.html", "20150814202045_hcdulkladno.cz_roster_.html"]
  .map((f) => R(`archive/raw/html/${f}`)).filter(existsSync).map((f) => readFileSync(f, "utf8"));
const publishedHeight = new Map();
for (const html of rosterHtml) {
  for (const m of html.matchAll(/<div class="profil" id="(\d+)">[\s\S]*?<h4>([^<]+)<span>[\s\S]*?Výška<\/td>\s*<td>\s*(\d+)\s*cm/g)) {
    publishedHeight.set(Number(m[1]), Number(m[3]));
  }
}
const ARCHIVE_SLUGS = { 23: "michal-dudek", 24: "filip-kadlec", 25: "dusan-kriz", 26: "michal-voracek", 27: "michal-schroder" };
const archivePhotos = { 23: "20150925012718_hcdulkladno.cz_images_player_23.JPG", 24: "20150925041244_hcdulkladno.cz_images_player_24.JPG", 25: "20150925061114_hcdulkladno.cz_images_player_25.JPG", 26: "20150925073813_hcdulkladno.cz_images_player_26.JPG" };
const rosterBySeason = new Map();
for (const s of archive.seasons) {
  if (!s.roster) continue;
  rosterBySeason.set(s.seasonId, s.roster);
  for (const r of s.roster) {
    const [last, ...first] = r.name.split(" ");
    let slug = [...players.values()].find((p) => p.dbId === r.playerId)?.slug ?? ARCHIVE_SLUGS[r.playerId];
    if (!slug) { warn(`archive roster player without slug: ${r.name} (${r.playerId})`); continue; }
    if (!players.has(slug)) {
      players.set(slug, {
        slug, dbId: r.playerId, first: first.join(" "), last, nickname: null, position: null, stick: null, heightCm: null, heightSource: null, birthYear: null,
        photo: archivePhotos[r.playerId] ? `players/${slug}.jpg` : null, photoFrom: archivePhotos[r.playerId] ? { archive: archivePhotos[r.playerId] } : null,
        roles: [], sheetOnly: false, captaincy: null, localHeight: null,
      });
      index(slug, r.name, `${first.join(" ")} ${last}`);
    }
    const p = players.get(slug);
    p.nickname = r.nickname || p.nickname;
    p.position = POS[r.positionGroup] ?? p.position;
    p.stick = STICK[r.shoots] ?? p.stick;
    if (r.birthYearPublic && r.birthYear) p.birthYear = r.birthYear;
    const h = publishedHeight.get(r.playerId);
    if (h) { p.heightCm = h; p.heightSource = r.source; }
  }
}
for (const p of players.values()) {
  if (p.localHeight && p.heightCm && p.localHeight !== p.heightCm) warn(`height differs for ${p.slug}: DB ${p.localHeight}, published ${p.heightCm} (published used)`);
  if (!p.heightCm && p.localHeight) warn(`height of ${p.slug} only in the DB (${p.localHeight} cm), not on an archived roster page – not shown`);
}

// Sheet-only names: a profile only when a sheet proves they played (see attendance below). Birth
// years from their public EliteProspects / hokej.cz profiles; nicknames from a club member.
const SHEET_ONLY = [
  { slug: "artyom-arkhipov", first: "Artyom", last: "Arkhipov", names: ["Arkhipov Artyom", "Artyom Arkhipov"] },
  { slug: "michal-chvojka", first: "Michal", last: "Chvojka", names: ["Chvojka Michal"] },
  { slug: "jiri-dudacek", first: "Jiří", last: "Dudáček", names: ["Dudáček Jiří"], birthYear: 1962,
    // Photo chosen by a club member (Kladenský deník, exhibition game), cropped in data/import/portraits/.
    photoFile: "data/import/portraits/jiri-dudacek.jpg" },
  { slug: "vladimir-kames", first: "Vladimír", last: "Kameš", names: ["Kameš Vladimír"], nickname: "Čavar", birthYear: 1964,
    // Photo chosen by a club member (Kladno ice rink, image search result), cropped in data/import/portraits/.
    photoFile: "data/import/portraits/vladimir-kames.jpg" },
  { slug: "pavel-krasa", first: "Pavel", last: "Krása", names: ["Krása Pavel"] },
];
for (const s of SHEET_ONLY) {
  players.set(s.slug, { slug: s.slug, dbId: null, first: s.first, last: s.last, nickname: s.nickname ?? null, position: null, stick: null, heightCm: null, heightSource: null, birthYear: s.birthYear ?? null, photo: s.photoFile ? `players/${s.slug}.jpg` : null, photoFrom: s.photoFile ? { file: s.photoFile } : null, roles: [], sheetOnly: true, captaincy: null, localHeight: null });
  index(s.slug, ...s.names);
}
// Known only from the Kladenský deník report of the last game (2015/16, "Michl 3"); a club member
// identified him as Ondřej Michl (December 2026).
players.set("ondrej-michl", { slug: "ondrej-michl", dbId: null, first: "Ondřej", last: "Michl", nickname: null, position: null, stick: null, heightCm: null, heightSource: null, birthYear: 1983, photo: null, photoFrom: null, roles: [], sheetOnly: false, captaincy: null, localHeight: null, extraSources: () => [SRC.denik2015] });
index("ondrej-michl", "Michl Ondřej");
const findPlayer = (name) => (name ? nameIndex.get(norm(name)) ?? null : null);
const fullName = (slug) => { const p = players.get(slug); return p ? `${p.first} ${p.last}` : null; };

// ================================================================== game sheets
const sheetByDate = new Map(local.sheets.games.map((g) => [g.date, g]));
const UNMARKED = /(NO crossed-out|nothing struck|no strike-outs|not marked|cannot be confirmed|not determinable|attendance unknown|no marks show|home none|who dressed)/i;
const DUL_STRUCK_TEXT = /(Důl crossed out|away: Heller)/;

/** Our side of a sheet and whether it marks who played (struck-out rows = did not play). */
const sheetSide = (g) => (isOurs(g.home) || /Důl/.test(g.home) ? "home" : "away");
const attendanceMarked = (g) => {
  const side = sheetSide(g);
  const notes = g.legibility_notes ?? "";
  const struck = g.lineups[side].some((p) => p.struck_out === true);
  if (struck && !/who dressed is not marked/i.test(notes)) {
    if (side === "home" && /home none/i.test(notes)) return false;
    return true;
  }
  if (DUL_STRUCK_TEXT.test(notes) && !/Důl printed roster has NO/i.test(notes)) return true;
  return false;
};
const surname = (written) => {
  const w = String(written ?? "").trim();
  if (!w) return null;
  // Sheets write "Surname First"; a few rows are "First Surname" (Artyom Arkhipov, Gabriel Jačman).
  return w.split(/\s+/)[0];
};

// ================================================================== reports (news articles)
const ANON = [
  // Disciplinary decision of 17 Nov 2013: published without the opposing player's name (brief §4).
  [/Samson Robert/g, "hráč soupeře"],
  // Report of 21 Dec 2013 accuses a named opposing player of an assault; the name is left out
  // (notes/DECISIONS.md – privacy of a private person; the number stays).
  [/č\. 15 = Marek Kiss/g, "č. 15 (hráč soupeře)"],
  [/brejku Marek Kiss/g, "brejku hráč soupeře č. 15"],
];
const anonymize = (s) => ANON.reduce((t, [rx, to]) => t.replace(rx, to), s);
const TYPO = [[/akitvity/g, "aktivity"], [/samostatnho/g, "samostatného"], [/vyhráném/g, "vyhraném"]];
const fixTypos = (s) => TYPO.reduce((t, [rx, to]) => t.replace(rx, to), s);

const reportsByDate = new Map();
for (const a of local.articles) {
  if (a.type === "match_report") reportsByDate.set(a.date_of_match, { kind: "text", paragraphs: htmlToParagraphs(a.html_verbatim).map(anonymize).map(fixTypos), author: a.author ?? null, decision: a.subtype ? true : false, source: SRC.db });
  if (a.type === "external_match_report") reportsByDate.set(a.date_of_match, { kind: "link", url: a.url, publisher: "Kladenský deník" });
}
for (const a of archive.articles) {
  if (a.isPlaceholder) continue;
  const prev = reportsByDate.get(a.date);
  const paragraphs = a.paragraphs.map(anonymize).map(fixTypos);
  if (prev?.kind === "text") {
    const same = norm(prev.paragraphs.join(" ")).slice(0, 400) === norm(paragraphs.join(" ")).slice(0, 400);
    if (!same) warn(`report ${a.date}: archive text differs from the DB text (DB kept)`);
    prev.source2 = sourceOf(a.source);
    continue;
  }
  reportsByDate.set(a.date, { kind: "text", paragraphs: paragraphs.filter((p) => !/^\d\. hvězda utkání/.test(p)), stars: a.stars ?? [], author: null, source: sourceOf(a.source) });
}

// ================================================================== games
const ROUND_STAGE = { regular: { cs: "základní část", en: "regular season" }, "play-out": { cs: "play-out", en: "play-out" }, "play-off": { cs: "play-off", en: "play-off" } };
const allGames = [];
const gameSlugs = new Set();
const makeSlug = (date, opponent) => {
  let slug = `${date}-${slugify(opponent)}`;
  let i = 2;
  while (gameSlugs.has(slug)) slug = `${date}-${slugify(opponent)}-${i++}`;
  gameSlugs.add(slug);
  return slug;
};
const resultOf = (score, ours) => {
  if (!score || !ours) return null;
  const d = ours === "home" ? score[0] - score[1] : score[1] - score[0];
  return d > 0 ? "w" : d < 0 ? "l" : "d";
};
/** "3x Škvor, 2x Nový, Skácel" -> [{ name, goals }] */
const parseScorerList = (raw) => String(raw ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
  const m = /^(\d+)\s*x\s*(.+)$/i.exec(s) ?? /^(.+?)\s+(\d+)$/.exec(s);
  if (m && /^\d+$/.test(m[1])) return { name: m[2].trim(), goals: Number(m[1]) };
  if (m) return { name: m[1].trim(), goals: Number(m[2]) };
  return { name: s, goals: 1 };
});

const baseGame = (o) => {
  const home = teamName(o.home);
  const away = teamName(o.away);
  const ours = home === TEAM ? "home" : away === TEAM ? "away" : null;
  if (!ours) warn(`game without HC Důl Kladno: ${o.date} ${o.home} – ${o.away}`);
  const opponent = ours === "home" ? away : home;
  return {
    slug: o.date ? makeSlug(o.date, opponent) : null,
    seasonId: o.seasonId, date: o.date ?? null, dateNote: o.dateNote ?? null, time: o.time ?? null, venue: o.venue ?? null,
    stage: o.stage ?? null, round: o.round ?? null, home, away, ours, opponent,
    score: o.score ?? null, result: o.result ?? resultOf(o.score ?? null, ours), annulled: !!o.annulled,
    scoreNote: o.scoreNote ?? null, onIce: o.onIce ?? null, shootout: o.shootout ?? null,
    periods: o.periods ?? null, penaltiesCount: o.penaltiesCount ?? null,
    scorers: o.scorers ?? null, goals: null, lineup: null, goalies: null, penalties: null, pim: null,
    report: null, stars: null, links: o.links ?? [], sheet: null, notes: o.notes ?? [], sources: uniqSources(o.sources ?? []),
  };
};

// ---- sheet details for a game
const goalTime = (t) => { const m = /^(\d+):(\d{2})$/.exec(t ?? ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const person = (x, ours) => {
  if (!x) return null;
  const written = x.name_as_written ?? null;
  const id = ours ? findPlayer(x.db_name ?? written) : null;
  if (ours && written && !id) warn(`sheet name not matched to a player: ${written}`);
  return { name: ours ? (id ? fullName(id) : written) : surname(written), id, number: x.jersey ?? null };
};
const applySheet = (game, sheet) => {
  const side = sheetSide(sheet);
  const sheetHome = teamName(sheet.home);
  if ((side === "home") !== (game.ours === "home") || (sheetHome !== game.home)) warn(`sheet sides differ from the game ${game.date}`);
  const marked = attendanceMarked(sheet);
  game.lineup = {
    marked,
    players: sheet.lineups[side].map((p) => {
      const id = findPlayer(p.db_name ?? p.name_as_written);
      if (!id) warn(`lineup name not matched: ${p.name_as_written} (${game.date})`);
      return { number: p.jersey ?? null, name: id ? fullName(id) : p.name_as_written, id, goalie: p.pos === "G" || players.get(id)?.position === "G", captain: p.captain ?? null, struck: p.struck_out === true };
    }),
  };
  // 13 Jan 2013: rows without a number presumably did not play (legibility notes).
  if (/unnumbered Důl rows .* presumably did not play/.test(sheet.legibility_notes ?? "")) {
    game.lineup.marked = true;
    for (const p of game.lineup.players) if (p.number == null) p.struck = true;
  }
  const goals = sheet.goals.map((g, i) => ({ ...g, i, t: goalTime(g.time) }));
  // A goal without a time follows the previous goal of its team (the sheet lists goals in order).
  for (const g of goals) if (g.t == null) { const prev = goals.filter((x) => x.team === g.team && x.i < g.i && x.t != null).at(-1); g.t = (prev?.t ?? (g.period - 1) * 1200) + 0.5; }
  goals.sort((a, b) => a.t - b.t || a.i - b.i);
  const run = [0, 0];
  game.goals = goals.map((g) => {
    if (g.team === "home") run[0]++; else run[1]++;
    const ours = g.team === game.ours;
    return {
      period: g.period, clock: g.time ?? null, side: g.team, ours,
      scorer: person(g.scorer, ours), assists: (g.assists ?? []).map((a) => person(a, ours)).filter(Boolean),
      score: [...run], type: g.type ?? null, uncertain: g.confidence === "low" || (g.uncertain_fields ?? []).length > 0,
    };
  });
  game.penalties = sheet.penalties.map((p) => ({
    period: p.period, clock: p.time ?? null, side: p.team, ours: p.team === game.ours, player: person(p.player, p.team === game.ours),
    minutes: p.minutes ?? null, offence: p.offence ?? null, uncertain: p.confidence === "low",
  }));
  game.pim = ["home", "away"].map((s) => game.penalties.filter((p) => p.side === s).reduce((t, p) => t + (p.minutes ?? 0), 0));
  game.goalies = (sheet.goalies ?? []).map((g) => ({ side: g.team, ours: g.team === game.ours, ...person(g, g.team === game.ours), from: g.from ?? null }));
  const conf = { high: 0, medium: 0, low: 0 };
  for (const e of [...sheet.goals, ...sheet.penalties]) conf[e.confidence ?? "high"]++;
  game.sheet = { confidence: conf, venue: sheet.venue ?? null, start: sheet.start ?? null, shootout: sheet.overtime_or_shootout ?? null };
  if (!game.periods && sheet.periods) game.periods = sheet.periods.map(pair);
  game.sources = uniqSources([...game.sources, SRC.sheets]);
  // Goals on the sheet vs the score: a forfeit keeps the on-ice score in onIce.
  const total = [game.goals.filter((g) => g.side === "home").length, game.goals.filter((g) => g.side === "away").length];
  const expect = game.onIce ?? game.score;
  if (expect && (total[0] !== expect[0] || total[1] !== expect[1])) warn(`sheet goals ${total.join(":")} vs score ${expect.join(":")} on ${game.date}`);
};

// ---- seasons with full data (local DB + sheets)
const localGames = (label) => {
  const s = local.seasons.find((x) => x.season === label);
  return s.matches.map((m) => {
    const sid = seasonId(label);
    const notes = [];
    let onIce = null, scoreNote = null, shootout = null;
    if (m.original_on_ice) {
      onIce = pair(m.original_on_ice.score);
      scoreNote = { cs: `kontumace, na ledě ${m.original_on_ice.score}`, en: `forfeit, ${m.original_on_ice.score} on the ice` };
      notes.push({ cs: "Disciplinární komise zápas kontumovala 5:0 pro HC Důl Kladno kvůli neoprávněnému startu hráče soupeře. Na ledě skončil 3:9.", en: "The disciplinary committee awarded the game 5:0 to HC Důl Kladno because an ineligible player had played for the opponent. On the ice it ended 3:9." });
    }
    if (m.result_note && /nájezd/.test(m.result_note)) {
      shootout = [1, 0];
      scoreNote = { cs: "série rozhodnuta nájezdy 1:0 pro Důl", en: "series decided by a shootout, 1:0 for Důl" };
      notes.push({ cs: "Prohra 4:5 v základní hrací době. Série play-out se Sokolem Cerhovice (6:2, 4:5) se rozhodla samostatnými nájezdy 1:0 pro HC Důl Kladno, rozhodující nájezd proměnil Lukáš Jeschke.", en: "Lost 4:5 in regulation time. The play-out series against Sokol Cerhovice (6:2, 4:5) was decided by a shootout, 1:0 for HC Důl Kladno; Lukáš Jeschke scored the deciding attempt." });
    }
    const ours = m.dul_home ? "home" : "away";
    const sc = (list, isOur) => (list ?? []).map((x) => ({ name: x.name ? (isOur && x.player_id ? fullName(x.player_id) : x.name) : null, id: isOur ? x.player_id ?? null : null, goals: x.goals, note: x.note ?? null }));
    const g = baseGame({
      seasonId: sid, date: m.date, time: m.start, venue: m.venue, stage: ROUND_STAGE[m.phase] ?? { cs: m.phase, en: m.phase }, round: m.phase === "regular" ? m.game_no : null,
      home: m.home, away: m.away, score: pair(m.score), onIce, scoreNote, shootout,
      periods: m.periods ? m.periods.map(pair) : null, penaltiesCount: pair(m.penalties_count_raw),
      scorers: { [ours]: sc(m.scorers_dul, true), [ours === "home" ? "away" : "home"]: m.scorers_opp ? sc(m.scorers_opp, false) : null },
      notes, sources: [SRC.db],
    });
    if (m.original_on_ice?.periods) g.periods = m.original_on_ice.periods.map(pair);
    const sheet = sheetByDate.get(m.date);
    if (sheet) applySheet(g, sheet);
    else warn(`no game sheet for ${m.date} (${m.home} – ${m.away})`);
    const r = reportsByDate.get(m.date);
    if (r?.kind === "link") g.links.push({ label: "Kladenský deník", url: r.url });
    return g;
  });
};

const ext = (label) => extSeason(label);
const vysTime = (label) => new Map((ext(label)?.results ?? []).map((r) => [`${r.date}|${teamName(r.home)}`, r]));

// 2011/12: results from vysledky.com; the two games with HC Lány also from the HC Lány website.
const s1112 = ext("2011/12").results.map((r) => {
  const lany = overlap.headToHeadWithHcLany.find((h) => h.seasonId === "2011-12" && teamName(h.home) === teamName(r.home) && h.score === r.score);
  const notes = [];
  let date = r.date, time = r.time;
  if (lany && lany.date !== r.date) {
    // vysledky.com wins (club decision, December 2026); the HC Lány website's report gives another day.
    notes.push({ cs: `Datum podle vysledky.com; starý web HC Lány uváděl ${lany.date.split("-").reverse().map(Number).join(". ")}.`, en: `Date from vysledky.com; the old HC Lány website gave ${lany.date}.` });
    time = time ?? lany.time;
  }
  const forfeit = /kontumace/.test(r.note ?? "");
  return baseGame({
    seasonId: "2011-12", date, time: time ?? lany?.time ?? null, venue: lany?.venue ?? null,
    stage: r.stage === "finále" ? { cs: "finálová skupina", en: "final group" } : { cs: "základní část, skupina A", en: "regular season, group A" }, round: r.round,
    home: r.home, away: r.away, score: pair(r.score), scoreNote: forfeit ? { cs: "kontumace", en: "forfeit" } : null,
    notes, sources: [SRC.vysledky(r.source), lany ? SRC.hclany(lany.source) : null],
  });
});

const s1213 = localGames("2012/13");
{
  // The second play-out game against Hořovice is only on vysledky.com.
  const r = ext("2012/13").results.find((x) => x.date === "2013-03-09");
  if (r) s1213.push(baseGame({ seasonId: "2012-13", date: r.date, time: r.time, stage: ROUND_STAGE["play-out"], home: r.home, away: r.away, score: pair(r.score),
    notes: [{ cs: "Zápas je jen na vysledky.com; databáze ani zápisy klubu ho nemají. Mohlo jít o kontumaci.", en: "This game is only on vysledky.com; the club's database and game sheets do not have it. It may have been a forfeit." }],
    sources: [SRC.vysledky(r.source)] }));
  const extTimes = vysTime("2012/13");
  for (const g of s1213) { const v = extTimes.get(`${g.date}|${g.home}`); if (v) g.sources = uniqSources([...g.sources, SRC.vysledky(v.source)]); }
}
const s1314 = localGames("2013/14");
{
  const extTimes = vysTime("2013/14");
  for (const g of s1314) { const v = extTimes.get(`${g.date}|${g.home}`); if (v) g.sources = uniqSources([...g.sources, SRC.vysledky(v.source)]); }
}

// 2014/15: the archived old website (all 18 games) + kick-off times from vysledky.com.
const a1415 = archive.seasons.find((s) => s.seasonId === "2014-15");
const parseArchiveScorers = (raw) => {
  // "15:09 Filkorn (Veselý), Stoklasa (Kozelka P.), 30:03 Kozelka P." – commas inside () belong to assists.
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of String(raw ?? "")) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts.map((p) => {
    const m = /^(?:(\d{1,2}:\d{2})\s+)?([^()]+?)\s*(?:\(([^)]*)\))?$/.exec(p);
    if (!m) return null;
    return { time: m[1] ?? null, scorer: m[2].trim(), assists: m[3] ? m[3].split(",").map((s) => s.trim()).filter(Boolean) : [] };
  }).filter(Boolean);
};
const s1415 = a1415.matches.map((m) => {
  const v = vysTime("2014/15").get(`${m.date}|${teamName(m.home)}`);
  if (!v) warn(`2014/15 game ${m.date} not on vysledky.com`);
  else if (pair(v.score)?.join(":") !== m.scoreHomeAway.join(":")) warn(`2014/15 ${m.date}: vysledky ${v.score} vs old site ${m.scoreHomeAway.join(":")}`);
  const forfeit = /kontumace/.test(v?.note ?? "");
  const g = baseGame({
    seasonId: "2014-15", date: m.date, time: m.time ?? v?.time ?? null, venue: m.venue ?? null, stage: { cs: "základní část", en: "regular season" }, round: m.no,
    home: m.home, away: m.away, score: m.scoreHomeAway, scoreNote: forfeit ? { cs: "kontumace", en: "forfeit" } : null,
    notes: forfeit ? [{ cs: "Podle vysledky.com kontumace 5:0 pro Solopisky.", en: "A 5:0 forfeit for Solopisky according to vysledky.com." }] : [],
    sources: [SRC.oldWeb(m.source), v ? SRC.vysledky(v.source) : null, m.venueSource ? SRC.oldWeb(m.venueSource) : null],
  });
  const d = m.detail;
  if (d) {
    if (d.periods) g.periods = d.periods;
    if (d.penaltiesRaw) g.penaltiesCount = pair(d.penaltiesRaw);
    const teams = Object.keys(d.scorersRaw ?? {});
    const timeline = [];
    for (const t of teams) {
      const side = teamName(t) === g.home ? "home" : "away";
      const list = d.scorersRaw[t] === "doplníme" ? [] : parseArchiveScorers(d.scorersRaw[t]);
      list.forEach((x, i) => timeline.push({ ...x, side, i }));
    }
    if (timeline.length && timeline.every((x) => x.time || timeline.some((y) => y.side === x.side && y.i < x.i))) {
      for (const x of timeline) if (!x.time) { const prev = timeline.filter((y) => y.side === x.side && y.i < x.i && y.time).at(-1); x.t = goalTime(prev.time) + 0.5; } else x.t = goalTime(x.time);
      timeline.sort((a, b) => a.t - b.t);
      const run = [0, 0];
      g.goals = timeline.map((x) => {
        if (x.side === "home") run[0]++; else run[1]++;
        const ours = x.side === g.ours;
        const who = (n) => { if (!ours) return { name: n, id: null, number: null }; const id = [...players.values()].find((p) => norm(p.last) === norm(n.replace(/\s.*$/, "")) && rosterBySeason.get("2014-15")?.some((r) => r.name.startsWith(p.last)))?.slug ?? null; return { name: id ? fullName(id) : n, id, number: null }; };
        return { period: Math.min(3, Math.floor((x.t ?? 0) / 1200) + 1), clock: x.time, side: x.side, ours, scorer: who(x.scorer), assists: x.assists.map(who), score: [...run], type: null, uncertain: !x.time };
      });
      const tot = [g.goals.filter((x) => x.side === "home").length, g.goals.filter((x) => x.side === "away").length];
      if (tot.join(":") !== g.score.join(":")) { warn(`2014/15 ${m.date}: archive goals ${tot.join(":")} vs score – timeline dropped`); g.goals = null; }
    }
    g.sources = uniqSources([...g.sources, SRC.oldWeb(d.source)]);
  }
  return g;
});

// 2015/16: two games, then the club withdrew; the results were annulled.
const s1516 = ext("2015/16").results.map((r) => {
  const g = baseGame({ seasonId: "2015-16", date: r.date, time: r.time, stage: { cs: "základní část (anulováno)", en: "regular season (annulled)" }, round: r.round, home: r.home, away: r.away, score: pair(r.score), annulled: true,
    notes: [{ cs: "HC Důl Kladno po dvou kolech odstoupil ze soutěže a jeho výsledky byly anulovány.", en: "HC Důl Kladno withdrew from the league after two rounds and its results were annulled." }],
    sources: [SRC.vysledky(r.source)] });
  if (r.date === "2015-10-31") {
    // Kladenský deník clipping in the club's last Facebook post (periods and scorers).
    g.periods = [[0, 2], [3, 3], [4, 2]];
    g.scorers = { home: parseScorerList("Knotek 3, Omrai 2, Špaldoň, Axamit"), away: parseScorerList("Michl 3, Chýský 2, Michálek, Jeschke").map((x) => ({ ...x, id: findPlayer(`${x.name} ${players.get([...players.values()].find((p) => p.last === x.name)?.slug)?.first ?? ""}`), name: x.name })) };
    for (const x of g.scorers.away) { const p = [...players.values()].find((q) => q.last === x.name && !q.sheetOnly); x.id = p?.slug ?? null; x.name = p ? fullName(p.slug) : x.name; }
    g.sources = uniqSources([...g.sources, SRC.denik2015]);
    g.notes.push({ cs: "„To nebyla derniéra, to byl náš pohřeb,“ řekl po zápase trenér František Dykast (Kladenský deník).", en: "“That wasn't a farewell, that was our funeral,” coach František Dykast said after the game (Kladenský deník)." });
  }
  return g;
});

// Earlier seasons: only the games against HC Lány are known (HC Lány website and club archive).
const lanyGames = new Map();
for (const h of overlap.headToHeadWithHcLany) {
  const sid = h.seasonId;
  if (!/^(200[4-9]|2010)-/.test(sid)) continue;
  const score = pair(h.score);
  if (!score) continue;
  const corrected = ext(seasonLabel(sid))?.results?.find((r) => r.date === h.date && r.correctedByClubArchive);
  const finalScore = corrected ? pair(corrected.correctedByClubArchive.rawResult) : score;
  const notes = [];
  if (corrected) notes.push({ cs: `Výsledek podle archivu HC Lány (${corrected.correctedByClubArchive.rawResult}); starý web HC Lány uváděl ${h.score}.`, en: `Score from the HC Lány club archive (${corrected.correctedByClubArchive.rawResult}); the old HC Lány website gave ${h.score}.` });
  if (/dohráváno/.test(h.score)) notes.push({ cs: "Podle webu HC Lány dohráváno 3. 3. 2007.", en: "Completed on 3 March 2007 according to the HC Lány website." });
  const list = lanyGames.get(sid) ?? [];
  list.push(baseGame({ seasonId: sid, date: h.date ?? null, dateNote: h.dateNote ?? null, time: h.time ?? null, venue: h.venue && h.venue !== "-" ? h.venue : null,
    stage: null, round: h.round ? Number(String(h.round).replace(/\D+/g, "")) || null : null, home: h.home, away: h.away, score: finalScore, notes,
    sources: [h.source === "archiv-klubu" ? SRC.hclanyArchive(sid) : SRC.hclany(h.source)] }));
  lanyGames.set(sid, list);
}

// 2021/22: the same club played a short season in the AMHL Slaný amateur league (confirmed by a club
// member, 2026-12-13); the league was not completed. Results from the AMHL schedule.
const AMHL_MATCH = "https://amhl.estranky.cz/clanky/zapasy/hc-lany---hc-dul-kladno--3-7--24.10.2021-.html";
const s2122 = ext("2021/22").results.filter((r) => r.score).map((r) => baseGame({
  seasonId: "2021-22", date: r.date, time: r.time, venue: "Slaný", stage: { cs: "AMHL Slaný", en: "AMHL Slaný" }, round: null,
  home: r.home, away: r.away, score: pair(r.score),
  links: r.date === "2021-10-24" ? [{ label: "AMHL Slaný: HC Lány – HC Důl Kladno 3:7", url: AMHL_MATCH }, { label: "HC Lány – fotoalbum (rajce.net)", url: "https://www.rajce.idnes.cz/hclany/album/2021-10-24-hc-lany-hc-dul-kladno" }] : [],
  sources: [sourceOf(r.source)],
}));

// ================================================================== reports -> games and news
const newsItems = [];
const attachReports = (games) => {
  for (const g of games) {
    const r = reportsByDate.get(g.date);
    if (!r || r.kind !== "text") continue;
    const articleSlug = `${g.date}-${slugify(g.home)}-${slugify(g.away)}`;
    g.report = articleSlug;
    if (r.stars?.length) g.stars = r.stars.map((s) => ({ rank: s.rank, name: s.name, id: findPlayer(s.name), note: s.note }));
    newsItems.push({ slug: articleSlug, game: g, report: r });
  }
};

// ================================================================== season stats
const stats = {};
const statRow = (p, extra = {}) => ({ id: p.id ?? findPlayer(p.name), name: null, number: p.number ?? p.jersey ?? null, gp: p.gp ?? null, g: p.g ?? null, a: p.a ?? null, pts: p.pts ?? null, pim: p.pim ?? null, ...extra });
// "#" = jersey number in the season's last game the player played (old website legend). For seasons
// with game sheets we take it from the last sheet; otherwise the published/DB number.
const lastSheetNumber = (games, id) => {
  for (const g of [...games].reverse()) {
    const p = g.lineup?.players.find((x) => x.id === id && !x.struck);
    if (p?.number != null) return p.number;
  }
  return null;
};
const finishRows = (rows, games) => rows.map((r) => {
  if (!r.id) warn(`stats row without player: ${JSON.stringify(r)}`);
  return { ...r, name: fullName(r.id) ?? r.name, number: (games && lastSheetNumber(games, r.id)) ?? r.number };
});
/** Shutouts: 0 when no game of the season ended with no goal against on the ice. */
const shutoutsKnown = (games) => !games.some((g) => g.score && (g.onIce ?? g.score)[g.ours === "home" ? 1 : 0] === 0 && !g.annulled);

{
  const l = local.seasons.find((s) => s.season === "2012/13");
  const goalieIds = new Set(l.goalies.rows.map((r) => r.player_id));
  stats["2012-13"] = {
    columns: "full",
    skaters: finishRows(l.scoring.rows.filter((r) => !goalieIds.has(r.player_id)).map((r) => statRow({ ...r, id: r.player_id })), s1213),
    goalies: finishRows(l.goalies.rows.map((r) => statRow({ ...r, id: r.player_id }, { min: r.minutes, ga: r.ga, w: r.w, d: r.d, l: r.l, so: shutoutsKnown(s1213) ? 0 : null, a: null, pts: null })), s1213),
    source: SRC.db, published: null,
    notes: [
      { cs: "Statistiky z databáze starého webu klubu (stav po play-out, 11. 3. 2013). Zahrnují základní část i tři zápasy play-out; druhý zápas s Hořovicemi (jen na vysledky.com) v nich není.", en: "Statistics from the old club website's database (after the play-out, 11 March 2013), regular season and three play-out games; the second game against Hořovice (only on vysledky.com) is not included." },
      { cs: "Součet gólů hráčů se od soupisu střelců u zápasů liší (Ivan Hauf 6 gólů ve statistikách, 5 u zápasů); 10. gól se Hořovicemi nemá na zápisu jistého střelce.", en: "Player goals differ slightly from the game scorer lists (Ivan Hauf 6 in the statistics, 5 in the games); the 10th goal against Hořovice has no certain scorer on the sheet." },
    ],
  };
}
const archiveStats = (sid, games) => {
  const a = archive.seasons.find((s) => s.seasonId === sid);
  const st = a.stats;
  const goalieIds = new Set(st.goalies.map((r) => findPlayer(r.name)));
  return {
    columns: "full",
    skaters: finishRows(st.players.filter((r) => !goalieIds.has(findPlayer(r.name))).map((r) => statRow({ ...r, id: findPlayer(r.name) })), null),
    goalies: finishRows(st.goalies.map((r) => statRow({ ...r, id: findPlayer(r.name) }, { min: r.min, ga: r.ga, w: r.w, d: r.t, l: r.l, so: shutoutsKnown(games) ? 0 : null, a: r.a ?? null, pim: r.pim ?? null, pts: null })), null),
    source: SRC.oldWeb(st.source), published: st.generatedAt ?? null, notes: [],
  };
};
stats["2013-14"] = archiveStats("2013-14", s1314);
{
  // Compare with the DB (same website, earlier dump).
  const l = local.seasons.find((s) => s.season === "2013/14");
  for (const r of l.scoring.rows) {
    const a = stats["2013-14"].skaters.find((x) => x.id === r.player_id);
    if (!a) { warn(`2013/14 DB stats row not on the published page: ${r.name}`); continue; }
    if (a.gp !== r.gp || a.g !== r.g || a.a !== r.a || a.pim !== r.pim) warn(`2013/14 stats differ for ${r.name}: published ${a.gp}/${a.g}/${a.a}/${a.pim}, DB ${r.gp}/${r.g}/${r.a}/${r.pim}`);
  }
  const lg = new Map(l.goalies.rows.map((r) => [r.player_id, r]));
  for (const g of stats["2013-14"].goalies) { const r = lg.get(g.id); if (r?.pim != null) g.pim = r.pim; }
  stats["2013-14"].notes.push(
    { cs: "Statistiky zveřejněné na starém webu klubu (vygenerovány 15. 3. 2014), všechny zápasy včetně play-off. Trestné minuty brankářů z databáze webu.", en: "Statistics published on the old club website (generated 15 March 2014), all games incl. the play-off. Goalies' penalty minutes from the website's database." },
    { cs: "Drobné nesoulady ve zdroji: hráči mají v součtu 75 gólů, tým 76; brankáři 77 inkasovaných gólů, tým 79 (jeden z nich je kontumační). Čísla jsou ponechána, jak je web zveřejnil.", en: "Small mismatches in the source: the players add up to 75 goals, the team scored 76; the goalies to 77 goals against, the team conceded 79 (one of them awarded by forfeit). The numbers are kept as published." },
  );
}
stats["2014-15"] = archiveStats("2014-15", s1415);
{
  const interim = a1415.statsInterimSnapshots?.[0];
  const heller = interim?.players.find((p) => /Heller/.test(p.name));
  stats["2014-15"].notes.push(
    { cs: "Konečné statistiky zveřejněné na starém webu klubu (vygenerovány 23. 3. 2015).", en: "Final statistics published on the old club website (generated 23 March 2015)." },
    { cs: "Ve zdroji drobné nesoulady: hráči mají v součtu 84 gólů, tým 83; brankáři 1 039 odchytaných minut z 1 080. Čísla jsou ponechána, jak je web zveřejnil.", en: "Small mismatches in the source: the players add up to 84 goals, the team scored 83; the goalies to 1,039 of 1,080 minutes. The numbers are kept as published." },
  );
  if (heller) {
    stats["2014-15"].interim = [{ ...statRow({ ...heller, id: findPlayer(heller.name) }), name: fullName(findPlayer(heller.name)), asOf: "2015-02-07", source: SRC.oldWeb(interim.source) }];
    stats["2014-15"].notes.push({ cs: `Rostislav Heller ve finálních statistikách chybí (zřejmě byl odebrán ze soupisky); v průběžných statistikách ze 7. 2. 2015 měl ${heller.gp} zápasy, ${heller.g}+${heller.a}, ${heller.pim} trestné minuty.`, en: `Rostislav Heller is missing from the final statistics (probably removed from the roster); the interim statistics of 7 February 2015 list ${heller.gp} games, ${heller.g}+${heller.a}, ${heller.pim} penalty minutes.` });
  }
}

// ================================================================== rosters
const rosters = {};
{
  const l = local.seasons.find((s) => s.season === "2012/13");
  rosters["2012-13"] = l.roster.rows.map((r) => ({ id: r.player_id, number: lastSheetNumber(s1213, r.player_id) ?? r.jersey, position: POS[r.position] ?? null, captain: r.captain ? "C" : r.assistant ? "A" : null }));
}
for (const sid of ["2013-14", "2014-15"]) {
  rosters[sid] = rosterBySeason.get(sid).map((r) => {
    const id = findPlayer(r.name);
    return { id, number: r.number, position: POS[r.positionGroup] ?? null, captain: r.captaincy ?? null, ...(r.inLatestSnapshot === false ? { leftDuringSeason: true } : {}) };
  });
}
// Captains (DB flags of the 2013/14 roster): Heller C, Hoffmann + Štechmiler A.
for (const sid of ["2012-13", "2013-14"]) for (const r of rosters[sid]) {
  const p = players.get(r.id);
  if (p?.captaincy && !r.captain) r.captain = p.captaincy;
}
// Sheet-only players who are proven to have played join the roster of that season.
/** Listed on 2012/13 sheets that do not mark who played; a club member confirmed they played (December 2026). */
const CONFIRMED_BY_MEMBER = new Set(["jiri-dudacek", "pavel-krasa"]);
const provenPlay = new Map();
for (const g of [...s1213, ...s1314]) {
  if (!g.lineup) continue;
  for (const p of g.lineup.players) {
    if (!p.id || !players.get(p.id)?.sheetOnly) continue;
    const event = [...(g.goals ?? []), ...(g.penalties ?? [])].some((e) => e.ours && (e.scorer?.id === p.id || e.player?.id === p.id || e.assists?.some((a) => a.id === p.id)));
    if ((g.lineup.marked && !p.struck) || event || (CONFIRMED_BY_MEMBER.has(p.id) && !p.struck)) {
      const set = provenPlay.get(p.id) ?? new Set();
      set.add(g.seasonId);
      provenPlay.set(p.id, set);
    }
  }
}
for (const p of [...players.values()].filter((x) => x.sheetOnly)) {
  const seasons = provenPlay.get(p.slug);
  if (!seasons) { warn(`sheet-only player ${p.slug}: no proof of play – no profile (notes/needs-review.json)`); players.delete(p.slug); continue; }
  for (const sid of seasons) rosters[sid].push({ id: p.slug, number: null, position: null, captain: null, sheetOnly: true });
}
// Lineup entries of removed sheet-only players stay as plain names (no link).
for (const g of [...s1213, ...s1314]) for (const p of g.lineup?.players ?? []) if (p.id && !players.has(p.id)) p.id = null;

// ================================================================== seasons index
/** status: "withdrawn" (left the league, results annulled) or "unfinished" (the league stopped). */
const P = (rank, of, cs, en, status) => ({ rank, of, cs, en, ...(status ? { status } : {}) });
const SEASONS = [
  ["1994-95", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(5, 7, "5. místo ze 7", "5th of 7"), "První sezóna po založení klubu.", "The club's first season after it was founded.", [SRC.about, SRC.wiki]],
  ...["1995-96", "1996-97", "1997-98", "1998-99", "1999-00", "2000-01", "2001-02", "2002-03"].map((id) => [id, "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(null, null, "dolní polovina tabulky", "lower half of the table"), "Pravidelný účastník okresní soutěže; přesné umístění se nedochovalo.", "A regular in the district league; the exact placing has not survived.", [SRC.about]]),
  ["2003-04", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(2, null, "2. místo", "2nd"), "Po příchodu posil z H.C. Hvězda Kladno do té doby největší úspěch.", "With new players from H.C. Hvězda Kladno, the best result until then.", [SRC.about, SRC.wiki]],
  ["2004-05", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(3, 7, "3. místo ze 7", "3rd of 7"), "Třetí místo i přes odchod hráčů z H.C. Hvězda.", "Third place despite the departure of the H.C. Hvězda players.", [SRC.about, SRC.wiki, SRC.hclanyArchive("2004-05")]],
  ["2005-06", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(2, 6, "2. místo ze 6", "2nd of 6"), "Vítěz základní části, ve finálové skupině druhý.", "Won the regular season, second in the final group.", [SRC.about, SRC.wiki, SRC.hclanyArchive("2005-06")]],
  ["2006-07", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(1, 5, "1. místo – okresní přeborník", "1st – district champions"), "Titul okresního přeborníka.", "District champions.", [SRC.about, SRC.wiki, SRC.hclany("https://hclany.estranky.cz/clanky/sezona-2006_2007.html")]],
  ["2007-08", "Okresní přebor mužů (OP Kladno)", "District championship (Kladno)", P(1, 4, "1. místo – okresní přeborník", "1st – district champions"), "Obhájený titul, před HC Lány díky vzájemným zápasům.", "Title defended, ahead of HC Lány on head-to-head games.", [SRC.about, SRC.wiki, SRC.hclany("https://hclany.estranky.cz/clanky/sezona-2007_2008.html")]],
  ["2008-09", "Meziokresní přebor mužů (Kladno, Beroun, Příbram)", "Inter-district championship (Kladno, Beroun, Příbram)", P(4, 5, "4. místo z 5 ve skupině", "4th of 5 in the group"), "První sezóna v meziokresní soutěži.", "The first season in the inter-district league.", [SRC.about, SRC.hclany("https://hclany.estranky.cz/clanky/sezona-2008_2009.html"), SRC.wiki, SRC.zebrak]],
  ["2009-10", "Meziokresní přebor mužů", "Inter-district championship", P(4, 8, "4. místo z 8", "4th of 8"), "Čtvrté místo v osmičlenné soutěži.", "Fourth in a league of eight.", [SRC.hclany("https://hclany.estranky.cz/clanky/sezona-2009_2010.html"), SRC.wiki]],
  ["2010-11", "Meziokresní přebor mužů, skupina A", "Inter-district championship, group A", P(3, 14, "3. místo ze 14", "3rd of 14"), "Druhé místo ve skupině A a vyhraný zápas o 3. místo; do soutěže přibyl okres Praha-západ.", "Second in group A, then won the third-place game; the Prague-West district joined the league.", [SRC.wiki, SRC.about, SRC.hclany("https://hclany.estranky.cz/clanky/sezona-2010-2011.html")]],
  ["2011-12", "Meziokresní přebor mužů", "Inter-district championship", P(7, 14, "7. místo ze 14", "7th of 14"), "Třetí ve skupině A, ve finálové osmičce sedmí.", "Third in group A, seventh in the final group of eight.", [SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=4680"), SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=4753"), SRC.wiki]],
  ["2012-13", "Meziokresní přebor mužů, skupina A", "Inter-district championship, group A", P(9, 13, "9. místo ze 13", "9th of 13"), "Pátí ve skupině A, po vyhraném play-out devátí.", "Fifth in group A, ninth after winning the play-out.", [SRC.about, SRC.db, SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=6639")]],
  ["2013-14", "Meziokresní přebor mužů, skupina A", "Inter-district championship, group A", P(6, 13, "6. místo ze 13", "6th of 13"), "Třetí ve skupině A, čtvrtfinále play-off s Obecnicí, celkově šestí.", "Third in group A, play-off quarter-final against Obecnice, sixth overall.", [SRC.about, SRC.db, SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=8240")]],
  ["2014-15", "Meziokresní přebor mužů", "Inter-district championship", P(6, 10, "6. místo z 10", "6th of 10"), "Poslední celá sezóna: 7 výher, 11 proher, skóre 83:81.", "The last full season: 7 wins, 11 losses, goals 83:81.", [SRC.oldWeb("https://web.archive.org/web/20150814202417/http://hcdulkladno.cz/table/"), SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=9429")]],
  ["2015-16", "Meziokresní přebor mužů", "Inter-district championship", P(null, 10, "odstoupil po 2 kolech", "withdrew after 2 rounds", "withdrawn"), "Po dvou kolech odstoupení ze soutěže, výsledky anulovány.", "Withdrew after two rounds; the results were annulled.", [SRC.vysledky("https://vysledky.com/soutez2.php?id_soutez=10639"), SRC.denik2015, SRC.wiki]],
  ["2021-22", "AMHL Slaný (amatérská liga)", "AMHL Slaný (amateur league)", P(3, 4, "3. místo ze 4 (nedohráno)", "3rd of 4 (not completed)", "unfinished"), "Krátký návrat: pět zápasů v amatérské lize ve Slaném, tři výhry včetně 7:3 nad Lány; soutěž se nedohrála.", "A short comeback: five games in the amateur league in Slaný, three wins including 7:3 against Lány; the league was not completed.", [sourceOf("https://amhl.estranky.cz/clanky/rozpis-zapasu-2021-2022.html"), sourceOf("https://amhl.estranky.cz/clanky/tabulka-2021-2022.html")]],
];

// ================================================================== tables
const row = (r) => ({ rank: r.rank ?? null, team: teamName(r.team), ours: isOurs(r.team), gp: r.gp ?? null, w: r.w ?? null, d: r.d ?? r.t ?? null, l: r.l ?? null, gf: r.gf ?? null, ga: r.ga ?? null, pts: r.pts ?? null });
const tablesFor = (label) => {
  const sid = seasonId(label);
  const out = [];
  const e = ext(label);
  for (const t of e?.tables ?? []) {
    const src = t.source === "archiv-klubu" ? SRC.hclanyArchive(sid) : sourceOf(t.source);
    if (t.rows) out.push({ title: t.stage ?? t.competition ?? "Tabulka", final: !/po \d+\. kole|Průběžné/i.test(t.stage ?? ""), rows: t.rows.map(row), raw: null, source: src, note: t.note ?? null });
    else if (t.rowsRaw) out.push({ title: t.stage, final: true, rows: null, raw: { columns: t.columns, rows: t.rowsRaw }, source: src, note: null });
  }
  return out;
};
const TABLE_TITLES = {
  "1. polovina": { cs: "1. polovina", en: "First half" }, "2. polovina": { cs: "2. polovina", en: "Second half" }, "konečná tabulka": { cs: "Konečná tabulka", en: "Final table" },
  "základní část": { cs: "Základní část", en: "Regular season" }, "Play-off OP 2005/06 (čtvrtfinále)": { cs: "Play-off – čtvrtfinále", en: "Play-off – quarter-finals" },
  "Finálová skupina": { cs: "Finálová skupina", en: "Final group" }, "Konečné pořadí OP 2005/06": { cs: "Konečné pořadí", en: "Final standings" },
  "Průběžné výsledky A-mužstva": { cs: "Tabulka po 14 kolech (poslední zveřejněná)", en: "Table after 14 rounds (last published)" },
  "KONEČNÁ TABULKA OP": { cs: "Konečná tabulka", en: "Final table" }, "KONEČNÁ TABULKA MOP": { cs: "Konečná tabulka skupiny Kladno–Beroun", en: "Final table, Kladno–Beroun group" },
  "Tabulka po 12. kole": { cs: "Tabulka po 12. kole", en: "Table after round 12" }, "MOP – skupina A": { cs: "Základní část – skupina A", en: "Regular season – group A" },
  "MOP – finále (vč. vzájemných zápasů ze ZČ)": { cs: "Finálová skupina (včetně vzájemných zápasů ze základní části)", en: "Final group (incl. head-to-head games of the regular season)" },
  MOP: { cs: "Konečná tabulka", en: "Final table" }, "MOP (konečná)": { cs: "Konečná tabulka", en: "Final table" }, "Tabulka": { cs: "Konečná tabulka", en: "Final table" },
};
const titled = (t) => ({ ...t, title: TABLE_TITLES[t.title] ?? { cs: t.title, en: t.title } });
const TABLE_NOTES = {
  "Team listed as \"HC Důl\"": null,
};
const tableNotes = (t) => {
  const n = t.note;
  if (!n) return null;
  if (/HC 1988 „B“ ve druhé polovině odstoupil/.test(n)) return { cs: n, en: "HC 1988 “B” withdrew in the second half." };
  if (/Konečná tabulka podle archivu klubu/.test(n)) return { cs: "Konečná tabulka podle archivu HC Lány. HC Lány a HC Ford V & M mají shodně 16 bodů, Lány jsou první s lepším skóre.", en: "Final table from the HC Lány club archive. HC Lány and HC Ford V & M have 16 points each; Lány are first on goal difference." };
  if (/Konečná tabulka po základní části/.test(n)) return { cs: "Konečná tabulka základní části; následovalo play-off a finálová skupina.", en: "Final table of the regular season, followed by the play-off and a final group." };
  if (/Team listed as "HC Důl"/.test(n)) return { cs: "Poslední zveřejněná tabulka (14 kol) na starém webu HC Lány, kde tým figuruje jako „HC Důl“.", en: "The last table published (14 rounds) on the old HC Lány website, where the team is listed as “HC Důl”." };
  if (/HC Důl 1st on head-to-head/.test(n)) return { cs: "HC Důl první díky vzájemným zápasům s HC Lány (body 4:4, skóre 17:14).", en: "HC Důl first on head-to-head games against HC Lány (points 4:4, goals 17:14)." };
  if (/Kladno–Beroun group/.test(n)) return { cs: "Konečná tabulka skupiny Kladno–Beroun základní části. Wikipedie uvádí, že tým pak ve skupině o umístění skončil celkově osmý (jiným zdrojem nepotvrzeno).", en: "Final table of the Kladno–Beroun group of the regular season. Wikipedia says the team then finished eighth overall in the placement group (not confirmed by another source)." };
  if (/GF\/GA not in source/.test(n)) return { cs: "Konečná tabulka podle webu HC Lány, bez skóre.", en: "Final table from the HC Lány website, without goals." };
  if (/listed only as "Kladno"/.test(n)) return { cs: "Jen tabulka po 12. kole (konečná se nedochovala), sloupce výher a remíz ve zdroji chybí. Tým je v ní uveden jako „Kladno“ – jediný kladenský tým skupiny.", en: "Only the table after round 12 survives (not the final one); the source lacks the win and draw columns. The team is listed as “Kladno”, the only Kladno team in the group." };
  return { cs: n, en: n };
};

const seasonTables = {};
for (const [sid] of SEASONS) seasonTables[sid] = tablesFor(seasonLabel(sid)).map(titled).map((t) => ({ ...t, note: tableNotes({ note: t.note }) }));
// 2012/13 and 2013/14: the club database (final regular-season tables) – the same numbers as vysledky.com.
for (const label of ["2012/13", "2013/14"]) {
  const l = local.seasons.find((s) => s.season === label);
  const sid = seasonId(label);
  const ext0 = seasonTables[sid][0];
  const same = ext0 && l.table.rows.every((r, i) => ext0.rows[i]?.team === teamName(r.team) && ext0.rows[i]?.pts === r.pts && ext0.rows[i]?.gf === r.gf);
  if (!same) warn(`${label}: DB table differs from vysledky.com`);
  seasonTables[sid] = [{ ...ext0, source: SRC.vysledky(ext0.source.url), alsoSource: SRC.db, note: label === "2013/14" ? { cs: "HC Důl Kladno a HC 1988 Kladno mají shodně 15 bodů; Důl je třetí díky vzájemným zápasům (9:9 a 11:7).", en: "HC Důl Kladno and HC 1988 Kladno both have 15 points; Důl are third on head-to-head games (9:9 and 11:7)." } : null }, ...seasonTables[sid].slice(1)];
}
// 2014/15: also the interim table of the old website is not needed – the final one equals vysledky.com.
// 2015/16: the final table lists Důl last with no games (results annulled).
seasonTables["2015-16"] = seasonTables["2015-16"].map((t) => ({ ...t, rows: t.rows?.map((r) => (r.ours ? { ...r, withdrawn: true } : r)) ?? null, note: { cs: "Konečná tabulka soutěže; HC Důl Kladno je v ní poslední bez zápasů, protože jeho dva výsledky byly po odstoupení anulovány.", en: "Final table of the league; HC Důl Kladno is last with no games because its two results were annulled after the withdrawal." } }));

// 2021/22: the AMHL table has inconsistent win/loss columns; games, wins and losses come from the
// schedule, which agrees with its goals and points (the HC Lány project made the same correction).
{
  const t = overlap.leagueTables.find((x) => x.seasonId === "2021-22");
  const rows = (t?.rows ?? []).map(row);
  seasonTables["2021-22"] = rows.length ? [{
    title: { cs: "Tabulka (soutěž nedohrána)", en: "Table (league not completed)" }, final: false, rows, raw: null,
    source: sourceOf("https://amhl.estranky.cz/clanky/tabulka-2021-2022.html"),
    note: { cs: "Soutěž se nedohrála (poslední odehraný zápas 26. 2. 2022). Pořadí, skóre a body podle tabulky AMHL; počty zápasů, výher a proher podle rozpisu, se kterým skóre i body souhlasí. Zápas HC Důl Kladno – HC Eternal plánovaný na 12. 3. 2022 výsledek nemá.", en: "The league was not completed (last game played on 26 Feb 2022). Ranks, goals and points from the AMHL table; games, wins and losses from the schedule, which agrees with the goals and points. The HC Důl Kladno – HC Eternal game scheduled for 12 Mar 2022 has no result." },
  }] : [];
  if (!rows.length) warn("2021/22: AMHL table not found in lany-overlap.json");
}

// Play-out / play-off brackets told in words.
const PHASES = {
  "2012-13": [
    { cs: "Play-out (o 9.–12. místo): HC Důl Kladno – Sokol Cerhovice 6:2 a 4:5, série rozhodnuta samostatnými nájezdy 1:0 pro Důl.", en: "Play-out (places 9–12): HC Důl Kladno – Sokol Cerhovice 6:2 and 4:5; the series was decided by a shootout, 1:0 for Důl." },
    { cs: "O 9. místo: HC Důl Kladno – HC Cvočkaři Hořovice 10:3 (vysledky.com uvádí i druhý zápas, 6:0 pro Důl).", en: "For 9th place: HC Důl Kladno – HC Cvočkaři Hořovice 10:3 (vysledky.com also lists a second game, 6:0 for Důl)." },
  ],
  "2013-14": [
    { cs: "Čtvrtfinále play-off: HC Důl Kladno – Slavoj Obecnice 2:4 a 4:7, postoupila Obecnice.", en: "Play-off quarter-final: HC Důl Kladno – Slavoj Obecnice 2:4 and 4:7; Obecnice went through." },
    { cs: "O 5. místo (oba týmy postoupily bez boje po odstoupení soupeřů): HC Důl Kladno – SK Velc Žilina 2:4.", en: "For 5th place (both teams advanced without playing after their opponents withdrew): HC Důl Kladno – SK Velc Žilina 2:4." },
  ],
};

// ================================================================== write seasons
rmSync(OUT("data/seasons"), { recursive: true, force: true });
const gamesBySeason = { "2011-12": s1112, "2012-13": s1213, "2013-14": s1314, "2014-15": s1415, "2015-16": s1516, "2021-22": s2122, ...Object.fromEntries(lanyGames) };
// Games against HC Lány with a report on hclany.cz: link it, and where this club's sources lack them, take the
// periods, penalty counts (home:away) and the HC Lány scorers from it. The 7 Dec 2014 report is HC Lány's copy
// of the article on the old hcdulkladno.cz website (match/detail/39), which the Wayback Machine did not keep.
const LANY_REPORTS = [
  { date: "2011-01-30", slug: "hc-lany-a-hc-dul-kladno-7-2", label: "HC Lány A – HC Důl Kladno 7:2", periods: [[3, 1], [3, 1], [1, 0]], pen: [8, 15], lany: "Bergmann 3, Máslo, Michl, Hamouz J., Slapnička" },
  { date: "2011-11-06", slug: "hc-dul-kadno-hc-lany-a-5-4", label: "HC Důl Kladno – HC Lány A 5:4", periods: [[2, 1], [1, 1], [2, 2]], pen: [5, 2], lany: "Hamouz J. 2, Suchánek, Štross P." },
  { date: "2012-01-07", slug: "hc-lany-a-hc-dul-kladno-5-4", label: "HC Lány A – HC Důl Kladno 5:4", periods: [[4, 2], [1, 1], [0, 1]], pen: [6, 5], lany: "Hamouz J. 2, Kuna, Bergmann I., Šafránek" },
  { date: "2012-10-27", slug: "hc-lany-a-hc-dul-kladno-3-6", label: "HC Lány A – HC Důl Kladno 3:6" },
  { date: "2012-12-16", slug: "hc-dul-kadno-hc-lany-a-3-5", label: "HC Důl Kladno – HC Lány A 3:5" },
  { date: "2013-11-24", slug: "hc-lany-a-hc-dul-kladno-1-4", label: "HC Lány A – HC Důl Kladno 1:4" },
  { date: "2014-01-18", slug: "hc-dul-kladno-hc-lany-a-5-3", label: "HC Důl Kladno – HC Lány A 5:3" },
  { date: "2014-12-07", slug: "hc-dul-kladno-hc-lany-a-6-3", label: "HC Důl Kladno – HC Lány A 6:3", periods: [[0, 1], [1, 1], [5, 1]], pen: [6, 11], lany: "Husák, Šafránek, Karas Martin", copy: true },
  { date: "2015-02-22", slug: "hc-lany-a-hc-dul-kladno-3-1", label: "HC Lány A – HC Důl Kladno 3:1", periods: [[1, 0], [1, 1], [1, 0]], pen: [5, 6], lany: "Michl 2, Karas Mart." },
];
const USED_EN = { "třetiny": "periods", "počet vyloučení": "penalty count", "střelci HC Lány": "HC Lány scorers" };
const capital = (s) => s.replace(/^./, (c) => c.toUpperCase());
const listOf = (xs, and) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ${and} ${xs.at(-1)}` : xs[0]);
for (const r of LANY_REPORTS) {
  const g = Object.values(gamesBySeason).flat().find((x) => x.date === r.date && x.opponent === "HC Lány");
  if (!g) { warn(`HC Lány report ${r.date}: no game`); continue; }
  const sum = (i) => r.periods?.reduce((s, p) => s + p[i], 0);
  if (r.periods && `${sum(0)}:${sum(1)}` !== g.score.join(":")) { warn(`HC Lány report ${r.date}: periods ${sum(0)}:${sum(1)} vs score ${g.score.join(":")}`); continue; }
  const url = `https://hclany.cz/aktuality/${r.slug}/`;
  g.links = [...g.links, { label: `hclany.cz: ${r.label}`, url }];
  const used = [];
  if (r.periods && !g.periods) { g.periods = r.periods; used.push("třetiny"); }
  if (r.pen && !g.penaltiesCount) { g.penaltiesCount = r.pen; used.push("počet vyloučení"); }
  const lanySide = g.ours === "home" ? "away" : "home";
  if (r.lany && !g.goals && !g.scorers?.[lanySide]?.length) {
    g.scorers = { ...(g.scorers ?? { [g.ours]: null }), [lanySide]: parseScorerList(r.lany).map((x) => ({ ...x, id: null, note: null })) };
    used.push("střelci HC Lány");
  }
  if (!used.length) continue;
  const where = r.copy
    ? { cs: "podle článku ze starého webu hcdulkladno.cz, který se zachoval jen na webu HC Lány", en: "from the article on the old hcdulkladno.cz website, which survives only on the HC Lány website" }
    : { cs: "podle reportu na webu HC Lány", en: "from the report on the HC Lány website" };
  g.notes.push({ cs: `${capital(listOf(used, "a"))} ${where.cs}.`, en: `${capital(listOf(used.map((u) => USED_EN[u]), "and"))} ${where.en}.` });
  g.sources = uniqSources([...g.sources, SRC.hclany(url)]);
}
for (const games of Object.values(gamesBySeason)) { attachReports(games); allGames.push(...games); }

// The opposing player the 21 Dec 2013 report accuses (#15 of HC 1988 Kladno) stays unnamed in the game
// data too: his goal and penalties are kept, his name is not (notes/DECISIONS.md, privacy).
const ANON_PLAYERS = [{ slug: "2013-12-21-hc-1988-kladno", side: "away", number: 15, scorerNames: ["Kiss"] }];
for (const a of ANON_PLAYERS) {
  const g = allGames.find((x) => x.slug === a.slug);
  if (!g) continue;
  const hide = (ref) => (ref && ref.number === a.number ? { ...ref, name: "hráč soupeře", id: null } : ref);
  for (const goal of g.goals ?? []) if (goal.side === a.side) { goal.scorer = hide(goal.scorer); goal.assists = goal.assists.map(hide); }
  for (const pen of g.penalties ?? []) if (pen.side === a.side) pen.player = hide(pen.player);
  for (const sc of g.scorers?.[a.side] ?? []) if (a.scorerNames.includes(sc.name)) sc.name = "hráč soupeře";
}
const seasonIndex = [];
for (const [sid, comp, compEn, placement, fact, factEn, sources] of SEASONS) {
  const games = (gamesBySeason[sid] ?? []).sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9") || (a.round ?? 0) - (b.round ?? 0));
  const level = stats[sid] ? "full" : games.length && !lanyGames.has(sid) ? "results" : games.length || seasonTables[sid]?.length ? "partial" : "placement";
  const file = {
    id: sid, label: seasonLabel(sid), competition: { cs: comp, en: compEn }, placement, keyFact: { cs: fact, en: factEn }, level,
    gamesNote: lanyGames.has(sid) ? { cs: "Z této sezóny známe jen zápasy s HC Lány (z webu a archivu HC Lány); celý rozpis se nedochoval.", en: "Only the games against HC Lány are known for this season (from the HC Lány website and club archive); the full schedule has not survived." } : null,
    games, tables: seasonTables[sid] ?? [], phases: PHASES[sid] ?? [], stats: stats[sid] ?? null, roster: rosters[sid] ?? null,
    sources: uniqSources(sources),
  };
  writeJson(OUT(`data/seasons/${sid}.json`), file);
  const played = games.filter((g) => g.score && !g.annulled);
  seasonIndex.push({ id: sid, label: seasonLabel(sid), competition: file.competition, placement, keyFact: file.keyFact, level, games: played.length, hasTable: file.tables.length > 0, hasStats: !!file.stats });
}
writeJson(OUT("data/seasons/index.json"), seasonIndex.reverse());

// ================================================================== players out
const out = [...players.values()].map((p) => ({
  slug: p.slug, first: p.first, last: p.last, nickname: p.nickname, position: p.position, stick: p.stick,
  heightCm: p.heightCm, birthYear: p.birthYear, photo: p.photo, roles: p.roles, sheetOnly: p.sheetOnly,
  sources: uniqSources([p.dbId && p.dbId <= 22 ? SRC.db : null, p.heightSource ? SRC.oldWeb(p.heightSource) : null, p.sheetOnly ? SRC.sheets : null, ...(p.extraSources?.() ?? [])]),
})).sort((a, b) => a.last.localeCompare(b.last, "cs") || a.first.localeCompare(b.first, "cs"));
writeJson(OUT("data/players/players.json"), out);
writeJson(OUT("data/import/photo-sources.json"), Object.fromEntries([...players.values()].filter((p) => p.photoFrom).map((p) => [p.slug, p.photoFrom])));

// ================================================================== careers outside the club
// Only confirmed identities (research/careers/careers.json); possible matches stay in
// research/careers/needs-review.json and notes/needs-review.json. The daily workflow
// (scripts/careers/) keeps the current season's rows up to date.
{
  const careersFile = R("careers/careers.json");
  if (existsSync(careersFile)) {
    const c = readJson(careersFile);
    const all = { ...c.players, ...c._additionalPlayers };
    const careers = {};
    for (const [slug, v] of Object.entries(all)) {
      if (!players.has(slug)) continue;
      if (v.identity && v.identity.status !== "confirmed") continue;
      const rows = (v.rows ?? []).map(({ via, ...r }) => ({ ...r, team: r.team, league: r.league ?? null }));
      if (!rows.length && !v.hclanyUrl) continue;
      careers[slug] = { hclanyUrl: v.hclanyUrl ?? null, active: v.stillActive?.value ?? false, rows };
      // EliteProspects' Důl rows are only a cross-check of the published 2014/15 statistics.
      for (const e of v.dulKladnoRowsFromExternal ?? []) {
        const st = stats[seasonId(e.season)];
        const mine = st && [...st.skaters, ...st.goalies].find((x) => x.id === slug);
        if (!mine) warn(`EP has ${slug} in Důl ${e.season}, the club statistics do not`);
        else if (e.g != null && (mine.gp !== e.gp || mine.g !== e.g || mine.a !== e.a)) warn(`EP ${slug} ${e.season} ${e.gp}/${e.g}/${e.a} vs club ${mine.gp}/${mine.g}/${mine.a}`);
      }
    }
    writeJson(OUT("data/players/careers.json"), careers);
  } else warn("research/careers/careers.json missing – careers not imported");
}

// ================================================================== news (match reports + club)
rmSync(OUT("src/content/news"), { recursive: true, force: true });
mkdirSync(OUT("src/content/news"), { recursive: true });
const yaml = (s) => JSON.stringify(s);
// Every match report was written by goalie Jakub Schröder: the early ones are signed "Schrédik", the
// later ones carry no author in the database (confirmed by a club member, 2026-12-13).
const REPORT_AUTHOR = "Jakub Schröder „Schrédik“";
for (const { slug, game, report: r } of newsItems) {
  const score = game.onIce && game.score ? `${game.score.join(":")}` : game.score?.join(":") ?? "";
  const title = `${game.home} – ${game.away} ${score}`;
  const fm = [
    "---", `title: ${yaml(title)}`, `date: ${yaml(game.date)}`, "topic: reporty", `game: ${yaml(game.slug)}`,
    r.decision ? null : `author: ${yaml(REPORT_AUTHOR)}`,
    r.source?.url ? `sourceUrl: ${yaml(r.source.url)}` : null,
    `source: ${yaml(r.source?.label ?? SRC.db.label)}`,
    r.decision ? "decision: true" : null,
    "---", "",
  ].filter((x) => x !== null).join("\n");
  writeFileSync(OUT(`src/content/news/${slug}.md`), `${fm}${r.paragraphs.join("\n\n")}\n`);
}
// One article on the end of the club: the withdrawal (November 2015) and the farewell (August 2016).
const clubNews = [
  {
    slug: "2016-08-11-konec-klubu", title: "Tým HC Důl Kladno končí", date: "2016-08-11",
    body: [
      "Po dvou kolech sezóny 2015/16 HC Důl Kladno v listopadu 2015 odstoupil z meziokresního přeboru. Podle Kladenského deníku (Jiří Nagy) za klub vedoucí týmu Rostislav Heller uvedl jako důvod nečekané omluvenky zejména mladších hráčů těsně před začátkem soutěže a několik dlouhodobých zranění; s úzkým kádrem by tým nebyl důstojným soupeřem a riskoval by zdraví hráčů.",
      "Posledním zápasem byla remíza 7:7 v Novém Strašecí. „To nebyla derniéra, to byl náš pohřeb,“ řekl deníku trenér a jeden ze zakládajících členů klubu František Dykast. Výsledky obou odehraných zápasů byly po odstoupení anulovány.",
      "Klub se 11. srpna 2016 rozloučil na své facebookové stránce:",
      "> Bohužel je to tak a bude se to týkat i dalších sezón. Tým HC DŮL KLADNO končí s definitivní platností v MOP. Děkujeme všem, od fanoušků až po rodiny hráčů... manželky a přítelkyně... (to hlavně 🙂 ). Byla to jízda.",
      "Zdroj: [příspěvek HC DŮL KLADNO na Facebooku](https://www.facebook.com/photo/?fbid=10154395446450489&set=a.598068971653933), 11. 8. 2016; článek „Hokejový Důl končí, nemá hráče“, Kladenský deník, 5. 11. 2015.",
    ],
  },
];
for (const n of clubNews) {
  writeFileSync(OUT(`src/content/news/${n.slug}.md`), `---\ntitle: ${yaml(n.title)}\ndate: ${yaml(n.date)}\ntopic: klub\nclipping: true\nsource: ${yaml("Facebook HC DŮL KLADNO; Kladenský deník")}\n---\n\n${n.body.join("\n\n")}\n`);
}

// ================================================================== report
mkdirSync(OUT("notes"), { recursive: true });
const counts = { seasons: seasonIndex.length, games: allGames.length, gamesWithPage: allGames.filter((g) => g.slug).length, players: out.length, news: newsItems.length + clubNews.length, sheets: allGames.filter((g) => g.sheet).length };
writeFileSync(OUT("notes/import-report.md"), `# Import report (scripts/import/run.mjs, ${new Date().toISOString().slice(0, 10)})\n\nCounts: ${JSON.stringify(counts)}\n\n## Warnings\n\n${report.join("\n")}\n`);
console.log(counts, `${report.length} warnings -> notes/import-report.md`);
