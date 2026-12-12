# How the website works

Technical notes for maintainers: data flow, automation, limits, configuration. For a quick start see the [README](../README.md); for building the same kind of site for another club with AI coding agents, see the [agentic playbook](agentic-playbook.md).

## Automation (GameStats → website)

The current season comes from the public GameStats pages of the BNB Cup
(`https://mini.gamestats.cz/i/bnb-cup`, no login). The logic is a port of the club's previous
automation and keeps its rules:

- **Parsers** (`scripts/gamestats/`): schedule, league matches, standings, team scoring (columns
  found by header names), match pages (goals, assists, penalties, line-ups, goalies), player pages
  (seasons, game log incl. penalty minutes).
- **Guards** (`scripts/gamestats/snapshot.mjs`): within one season numbers never go down (games
  played, goals, points, a finished score); thinner data than the previous snapshot is treated as a
  GameStats glitch and the previous values are kept. Every state is in git history.
- **Periods are 15 minutes**: GameStats shows a running clock (23:46), the site shows the time
  within the period (2nd period 8:46) – `scripts/gamestats/clock.mjs`.
- **Hand-edited extras**: penalties and notes per game (`data/manual/match-extras.json`),
  exhibition games such as Winter Classic (`data/manual/season-2026-27.json`).

## How it runs (GitHub Actions + Cloudflare Pages)

```
cron-job.org (every 15 min) ───workflow_dispatch──▶ GitHub Actions "Update data" (.github/workflows/update.yml)
   (or a manual run: workflow_dispatch)              1. gate: public GameStats schedule vs. committed snapshot
                                                     2. only when needed: npm run data:update (guards)
                                                     3. first run of each hour: npm run media:update (Rajče, YouTube)
                                                     4. 03 UTC hour: npm run phm:update (PHM Cup)
                                                     5. only when the data really changed: commit to main
                                                        "chore(data): update …" (github-actions[bot],
                                                        git pull --rebase, push)
                                                               │
every push to main (code or data) ──Git integration──▶ Cloudflare Pages project "hc-lany":
                                                        npm run build → dist/ deployed

Browser on match day ──polls──▶ /api/live (Pages Function, cached 30 s) ──▶ GameStats
```

- **Trigger**: the cron-job.org job "HC Lány web – update data" calls
  `POST /repos/jeschkelukas/hc-lany-web/actions/workflows/update.yml/dispatches` (`{"ref":"main"}`)
  every 15 minutes (:00 :15 :30 :45) with a fine-grained token (this repository only, Actions: write,
  stored only in cron-job.org, expires yearly). The hourly GitHub schedule at :40 is the backup, as
  GitHub runs schedules best effort. Concurrent runs queue (`concurrency: data`). A run can
  also be started by hand (Actions → "Update data" → Run workflow, inputs `force`, `refresh_games`). A
  `keepalive` job re-enables the workflow, because GitHub disables schedules after 60 days without
  repository activity.
- **Data are versioned in git.** `data/gamestats/snapshot.json` and the photos/logos in
  `src/assets/gamestats/` are committed by the workflow; git history is the backup of every state, and
  the committed snapshot is the baseline of the guards. No secrets anywhere: GameStats pages are public,
  the workflow pushes with its own `GITHUB_TOKEN`, Cloudflare builds through its GitHub app. No deploy
  hook, no Cloudflare token on GitHub, no cron worker, no KV. The data commits are named
  `chore(data): update <UTC time>` – pull (`git pull --rebase`) before pushing to `main`.
- **Gate** (`scripts/gate.mjs`, rules in `scripts/gamestats/plan.mjs`): the full update runs when a
  result is new or changed, a game of ours was added / moved / removed, a new season started, at the
  daily refresh (first run after 04:00 Prague time: late corrections, rosters, player pages) or when
  forced (workflow inputs `force`, `refresh_games`). Any error in the gate means "update".
- **Commit only on change** (`scripts/data-changed.mjs`, rules in `scripts/lib/changes.mjs`): every
  update stamps a new `updatedAt`, and every re-read match page a new `checkedAt`; if nothing else
  changed the committed snapshot is restored and nothing is pushed. So Cloudflare builds only when the
  data changed (and on code pushes).
- **Live games** never need a build: the match page and the home page poll `/api/live`
  (`public/live.js`: every 30 s while live, every 2 min otherwise, only on match day) and reload once
  the game is final; the final result then comes with the next data commit (within 15 minutes).
- If GameStats is down, `data:update` fails, nothing is committed and the site keeps the last data.

## Hosting (Cloudflare Pages)

- **Project** `hc-lany` (`wrangler.toml`), connected to the GitHub repository through the Cloudflare
  Pages Git integration: build command `npm run build`, output directory `dist`, Pages Functions from
  `functions/`. The site is served on its own domain `https://hclany.cz` (custom domain of the
  project; `www` and `http://` redirect to it) and stays reachable on `https://hc-lany.pages.dev`.
  `site` in `astro.config.mjs` (overridable with `SITE_URL`) makes canonical URLs, hreflang, Open Graph
  images and the sitemap point to `hclany.cz`. The English 404 page is copied to `en/404.html` after the
  build, because Pages answers a missing URL with the nearest `404.html` up the path.
- **Headers** (`public/_headers`): basic security headers on every page, a one-year cache for the
  hashed files in `/_astro/`, and `X-Robots-Tag: noindex` on the `pages.dev` addresses (production and
  previews) so only `hclany.cz` is indexed. URLs of renamed or moved sections redirect through
  `public/_redirects`.
- **Visitor statistics**: Cloudflare Web Analytics, which sets no cookies and does not follow
  individual visitors – so there is no consent banner. What the site processes is described on the
  privacy page (`/soukromi/`, `/en/privacy/`; text in `data/club/soukromi.md` and `soukromi.en.md`).
- **Function logs and metrics** of `/api/live` are in the Cloudflare dashboard (Workers & Pages → the
  project → Functions). `wrangler.toml` holds no `observability` block: the Pages configuration does
  not support it.

**Expected usage** (free plans): GitHub Actions is free for public repositories; a quiet run (gate
only) takes about 20 s, a full update 1–2 min. Data commits, and therefore Cloudflare Pages builds:
about 2–3 per game week (result, corrections, daily refresh when something changed) plus code
pushes – roughly 15–40 builds a month against the free limit of 500 builds a month. `/api/live` is
requested only on match days and cached for 30 s: a few hundred function requests per game, far below
the free 100,000 requests a day.

## New albums and videos (Rajče, YouTube)

`scripts/media/update.mjs` (`npm run media:update`) reads two public feeds – the Rajče RSS of the
club's latest albums (`https://www.rajce.idnes.cz/export/user/hclany/albums.rss`) and the Atom feed
of the YouTube channel (`https://www.youtube.com/feeds/videos.xml?user=lomberaci`) – no API key, two
requests plus a thumbnail per new item. A new album goes to `data/gallery/external.json`, a new video
to `data/gallery/videos.json`; each gets a news item in Czech (`src/content/news/`) and English
(`src/content/news-en/`): „Nové fotky: <album>“, „Nové video: <title>“ (videos uploaded on one day
form one item, as the club uploads matches in parts). Topic "Akce". The gallery groups the parts the
same way: „Nejnovější zápasy na videu“ shows one card per game (the part title without its number,
`videoGames()` in `src/lib/gallery-sort.ts`), at most four games, linking to the game's playlist when
`external.json` has one (that playlist then leaves the playlist list below), else to the first part.

- **Idempotent**: handled items are listed in `data/gallery/feeds.json`; the first run only records
  what is there. Delete an entry to process it again.
- **Hide** an item: its URL or video id in `data/manual/media-hidden.json` – it disappears from the
  gallery and its news item from the site (the file stays in git).
- **Once an hour**: the workflow runs every 15 minutes, `scripts/media/due.mjs` lets the media check
  run only on the first run of each hour (or when forced). A feed error only warns; the next hour tries again.

## PHM Cup careers

Some HC Lány players also play the PHM Cup (a Prague amateur league). `scripts/phm/update.mjs`
(`npm run phm:update`) reads their current-season stats from the public HMS/Wootera API behind the
phmcup.cz embeds – no login, no key – and rewrites only the current PHM season rows of the mapped
players in `data/players/external.json` (mapping and API settings: `data/players/phm.json`). Older
rows are never touched. The workflow runs it once a day in the 03 UTC hour (or on a forced run); a
network problem only warns. On the profile, a PHM season played at the same time as an HC Lány season
is listed under that HC Lány season and marked as concurrent in the outside career table.

## CPU budget (`/api/live`)

Pages Functions on the free plan get **10 ms of CPU per request** (waiting for the network does not
count). `/api/live` therefore stays lean: it reads the schedule with `leanSchedule()`
(`scripts/gamestats/lean.mjs`: `indexOf` to our league section and only our ~20 rows, no DOM parser,
no pass over the whole page; the full parser is only the fallback), parses one match page, computes the
Prague date without `Intl` (expensive on first use in a fresh isolate) and caches the answer 30 s at
the edge. Everything heavy (all match pages, rosters, player pages, the archive) runs in GitHub
Actions and in the Pages build, where no such limit applies.

Measured on 5 Dec 2026 with real GameStats pages (130 kB schedule, 30 kB match page), Node 22 on an
Apple M-series laptop, mocked network (`npm run bench:fixtures && npm run bench:cpu`, CPU time from
`process.cpuUsage`):

| Request | first (cold isolate) | later (median) |
| --- | --- | --- |
| `/api/live`, cache miss on match day (schedule + match page) | 3–5.5 ms | 1.4 ms |
| `/api/live`, cache miss on other days (schedule only) | 2–3.5 ms | 0.9 ms |
| `/api/live`, cache hit | 0.2 ms | 0.1 ms |

Cold parsers alone: lean schedule 1.1 ms, a match page 1.2 ms; warm: 0.11 ms, 0.18 ms (the full
`parseSchedule` would be 0.35 ms). The match page is parsed only for a game that is live or today –
other games are in the static pages already. Cloud CPUs can be slower than a laptop: the first
request of a fresh isolate on match day is the only case that could come near 10 ms; every request
within 30 s after it is a cache hit. After launch, the real numbers are in the Cloudflare dashboard
(Workers & Pages → the project → Functions → Metrics → CPU time); check them on the first match day.
If it ever stopped fitting, the fallback is to serve `/api/live` from a precomputed JSON or to switch
to Workers Paid (USD 5 a month, 30 s CPU).

## TypeScript

`npm run typecheck` checks three programs, all `strict` with `noUncheckedIndexedAccess`:

| Part | Language | Checked by |
| --- | --- | --- |
| Site (`src/`) | TypeScript and Astro | `astro check` (root `tsconfig.json`) |
| Pages Function (`functions/api/live.ts`) | TypeScript, bundled by wrangler | `tsc -p functions` (`@cloudflare/workers-types`, no DOM, no Node) |
| Node scripts (`scripts/`) and `src/lib/identity.mjs`, `src/lib/external-links.mjs` | JavaScript with `// @ts-check` and JSDoc types | `tsc -p scripts` (`allowJs` + `checkJs`, `@types/node`) |

**Why the scripts stay `.mjs`.** The "Update data" workflow runs `scripts/gate.mjs`,
`scripts/media/due.mjs`, `scripts/media/update.mjs`, `scripts/phm/update.mjs` and
`scripts/data-changed.mjs` every 15 minutes **before** (or without) `npm ci`, so they must run on
plain Node 22 with no dependency at all – a TypeScript loader such as `tsx` would force an `npm ci`
into every run, and Node 22's type stripping is still experimental. JSDoc types give the same compile-
time checks with zero runtime change: the GameStats parsers and guards execute exactly the code that
was checked. Shared types live next to their producers (`Schedule` in `schedule.mjs`, `Game` in
`game.mjs`, `Snapshot` in `snapshot.mjs`, …) and are imported with `/** @import … */`; TypeScript
files import them as types (`functions/api/live.ts`). The two `src/lib/*.mjs` modules stay JavaScript
for the same reason: `npm run players` and `npm run links:fix` import them from Node. Writers of
`data/gallery/*.json` use the data contract in `src/lib/schema.ts` as JSDoc types.

The `functions/` program also type-checks the GameStats parsers it imports, which proves they use
nothing Node-only. `npm run bench:cpu` transpiles `live.ts` with the project's TypeScript (types
erased only, as wrangler's esbuild does) before measuring it.

The unit tests are type-checked too: those of `src/` by `astro check`, those of `scripts/` (JavaScript with JSDoc, like
the scripts) by `tsc -p scripts`, and those of the function by `tsc -p functions/tsconfig.test.json`, which adds Node's
types for the test runner while `functions/tsconfig.json` stays Node-free.

Left as JavaScript without type checking: `public/*.js` (served to browsers as they are),
`scripts/migrate/` and the archive tools that belong to the one-off migration (`archive-check`,
`report-archive`, `old-site-map`, `fix-links`, `check-external`), and the config files.

## Tests

Unit tests run on [Vitest](https://vitest.dev) in Node (`npm test`; `npm run test:coverage` adds V8 coverage and fails
below the thresholds in `vitest.config.ts`). They sit next to the code they test, in its language: `src/**/*.test.ts`,
`functions/**/*.test.ts`, `scripts/**/*.test.mjs`.

| Area | What the tests pin down |
| --- | --- |
| `src/lib`, `src/i18n` | Formatting (dates, numbers, plurals, cs/en), the markdown renderer (HTML escaped, only safe link targets), old-website URL mapping, cs↔en routes, link fixes, club logos, player identities (never merging ml./st., typos only for review), form, goals and periods of the current season, archive rules (`archive-rules.ts`), gallery order (`gallery-sort.ts`), club-archive patches, ranking. Invariants of the committed snapshot and archive (unique slugs, results that match scores). |
| `scripts/gamestats` | Every parser on saved real pages (schedule, standings, scoring, match page, player page), the lean schedule giving exactly what the full parser gives, the clock, the guards (numbers never go down within a season, thinner data is rejected) and the gate (results, moved games, daily window across DST). |
| `scripts/media`, `scripts/phm`, `scripts/lib` | Rajče/YouTube feed parsing and the news items, PHM Cup rows and season merge, what counts as a data change. |
| `functions/api/live.ts` | The response for a live, today's, next or named game, the edge cache and the 502 path, with a mocked `fetch`. |

- **Fixtures**: trimmed copies of real GameStats pages (`scripts/gamestats/__fixtures__/`, read through its
  `index.mjs`) and of the two feeds (`scripts/media/__fixtures__/`), saved on 7 Dec 2026. When GameStats changes its
  markup, save the new page there and adjust the parser and the expected values together.
- **What is not unit-tested**: Astro pages and components (the build renders all of them and `check-links.mjs` checks
  every internal link), modules that need `astro:content`/`astro:assets` at import time (`news.ts`, `archive.ts`,
  `gallery.ts` – their pure rules are in `archive-rules.ts` and `gallery-sort.ts`), the one-off migration, and the
  network/git entry scripts (`update.mjs`, `gate.mjs`, `data-changed.mjs`, `media/update.mjs`), which are thin wrappers
  around tested modules.
- **No devDependencies in the workflow**: nothing outside the tests imports them, and `scripts/workflow.test.mjs`
  walks the imports of the scripts the "Update data" workflow runs without `npm ci` and fails if any reaches a package.
- **Accessibility** (`npm run test:a11y`, `scripts/a11y.mjs`): after the build, a tiny static server serves `dist/`
  the way Cloudflare Pages does (directory → `index.html`, a missing URL → the nearest `404.html`) and
  `@axe-core/playwright` checks 17 pages × Czech and English × three modes (light, dark from `prefers-color-scheme`,
  dark chosen in the theme switch, i.e. `localStorage` `hl-theme` → `data-theme`) against the WCAG 2.1 A/AA rules
  (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`). The single-item pages (a player, a game, an article, an album, a past
  season) are the first ones linked from their list page, in each language from its own list (not every article has
  an English version), so the set follows the data without fixed slugs. It waits for entry animations to finish, fails on any
  violation and prints rule, page, mode and element selectors. axe leaves out what it cannot measure ("needs review"):
  contrast of one-letter badges (V/R/P) and of text over images or overlapping layers – those are checked by hand.
- **CI** (`.github/workflows/ci.yml`): `npm run typecheck`, `npm run test:coverage`, `npm run build` and
  `npm run test:a11y` (Chromium headless shell only, cached per Playwright version; its system libraries come from apt)
  on pushes to `main` and on pull requests, read-only token, older runs of the same ref cancelled. Pure data paths (`data/gamestats`,
  `data/players`, `data/gallery`, `src/assets/gamestats`, `src/assets/gallery/external`, `src/content/news*`) are
  ignored, so the 15-minute data commits do not start it; Cloudflare still builds them.

Coverage on 7 Dec 2026: 240 tests, 94.6 % lines, 95.2 % functions, 80.8 % branches of the covered set
(`src/lib` 99.8 % lines, GameStats parsers 99.1 %, `/api/live` 100 %; `phm/update.mjs` 63 %, its `main()` is not run).

## Secrets and environment variables

| Name | Where | Secret | Purpose |
| --- | --- | --- | --- |
| `SITE_URL` | Pages env, local shell | no | Public URL: canonical links, RSS, hreflang, sitemap and robots.txt. |
| `GAMESTATS_URL` | `wrangler.toml` vars | no | GameStats league URL read by `/api/live`. |
| `REFRESH_GAMES` | workflow input, local shell | no | `1` = re-download all match pages, not only those of the last two weeks. |
| `DAILY` | set by the gate | no | `1` = daily refresh: read player pages even if nothing changed. |
| `FORCE` | workflow input | no | Run the full update even if the gate sees nothing new. |

There are no secrets in this project: the data sources are public, the workflow uses the
`GITHUB_TOKEN` GitHub gives every run, and Cloudflare builds through its GitHub app. Local values for
`wrangler pages dev` would go to `.dev.vars` (in `.gitignore`). No token or other secret belongs in the repository or
in log output.

## Player identities

Players are merged across seasons by name (`src/lib/identity.mjs`): letter case and diacritics are
ignored; "ml." and "st." are different people; swapped first/last names and probable typos are
**never merged automatically** – `npm run players` lists them for a decision, which goes to
`data/players/identities.json`:

```json
{ "merge": [["Jan Mairych", "Jan Mayrich"]], "separate": [["Jiří Švácha", "Jiří Švácha ml."]] }
```

Careers in other clubs (`data/players/external.json`) hold only hockey data from public sources,
confirmed by name and club/region, each row with its sources: seasons, clubs, leagues, stats, team
honours, and per player at most the birth year, stick hand and height – never full birth dates or other
personal data. Club logos for these rows are mapped in `data/players/club-logos.json` (files in
`src/assets/clubs/`, period logos where a good one exists); NHL seasons are highlighted.

## Migration from the old website

`npm run migrate` (`scripts/migrate/`) crawls hclany.estranky.cz politely (robots.txt respected,
one request at a time with pauses, cached in `.cache/`, no login) and writes articles to
`src/content/news/` (images to `src/assets/news/`), match reports parsed into the article
frontmatter (scorers, periods, penalties – the site attaches them to the games), seasons to
`data/seasons/`, club data to `data/club/`, documents to `public/dokumenty/`, photo albums to
`data/gallery/` + `src/assets/gallery/`, and links to Rajče albums and YouTube playlists (links only).
`scripts/archive-check.mjs` then repairs typos in old tables, applies `data/manual/table-fixes.json`
and computes HC Lány's row where an old table lacked it. Private phone numbers and birth dates are
dropped. The working report of the migration is written to the git-ignored `notes/` folder.

**Club archive (chairman).** Seasons the old website never had (2004/05, 2005/06) and corrections of
migrated seasons (games, rosters, goalie stats, team staff) are in `data/manual/club-archive.json`;
`src/lib/season-files.ts` applies them on top of `data/seasons/`, so a new migration keeps them. Its
photos are in `data/gallery/club-archive.json`. The archive is not public and is cited as text, never
as a link.

## Languages (Czech and English)

Czech is the main language at `/`; English lives under `/en/` with English section slugs
(`/en/games/`, `/en/standings/`, `/en/stats/`, `/en/roster/`, `/en/news/`, `/en/gallery/`,
`/en/club/`, `/en/past-seasons/`, `/en/game/…`, `/en/player/…`). Item slugs (games, players,
articles, seasons) are the same in both languages.

- **Texts**: every UI string is in `src/i18n/cs.ts` and `src/i18n/en.ts` (same shape; the English
  file is type-checked against the Czech one). Strings that come from data (venues, stages,
  positions, notes in past seasons, album titles…) are translated by `tx()` through
  `src/i18n/data-en.ts` (exact strings plus a few regex rules). Names of teams, players and
  competitions are never translated – „BNB Cup 2. liga“ stays as it is.
- **Locale without props**: `src/middleware.ts` runs every page inside `runInLocale()`
  (AsyncLocalStorage), so components call `useI18n()` / `dict()` / `locale()` directly. On English
  pages the middleware also rewrites internal links (`href`, `action`) to their `/en/` form with
  `toEn()` from `src/i18n/routes.ts`; an element with `data-keep-path` (written before `href`) is
  left alone – the language switch and the hreflang links use it.
- **English routes** are thin twins in `src/pages/en/` that render the Czech page component.
  They are generated – after adding or renaming a page run `npm run i18n:routes`.
- **Content**: English versions of articles are in `src/content/news-en/` with the same file name
  (collection `newsEn`). An article without one is shown on the English site in Czech, with an
  „Available in Czech only“ note and `lang="cs"`; its English URL is canonical at the Czech one
  and neither URL advertises hreflang alternates (`seoPaths` in `src/i18n/routes.ts`), so the
  sitemap lists only the Czech URL. Club history, documents and season texts:
  `data/club/historie.en.md`, `data/club/club.en.json`, `data/club/documents.en.json`,
  `data/seasons/en.json`. Documents and meeting minutes themselves stay Czech („in Czech“).
  The media update writes new album and video news items in both languages.
- **Switch**: the CS/EN control in the header (in the menu below 900 px) links to the same page in
  the other language and remembers the choice in `localStorage` (`hl-lang`). An explicit URL always
  wins: the only redirect is from the bare Czech home page `/` to `/en/`, for a visitor who chose
  English with the switch and arrives from outside the site (`src/lib/lang-redirect.ts`). `/en/` and
  every deep link stay as opened.
- **SEO**: `<html lang>`, canonical, `hreflang` cs/en/x-default on every translated page, `og:locale`;
  `scripts/sitemap.mjs` writes `dist/sitemap.xml` (with the language alternates, without pages
  canonical at another URL) and
  `dist/robots.txt` after the build. Both use `SITE_URL`.
- **Finding untranslated strings**: `I18N_MISSES=1 npm run build` writes the data strings that had
  no English version to `notes/i18n-misses.txt` (git-ignored).

## Home page animation

The home page headline (`src/components/LastMatchHero.astro`, or `Hero.astro` before the first game
of a season) shows the Winter Classic 2026 team photo on the ice. Only the Lány flag in it gently
waves – the players and the background stay still – via a small WebGL shader
(`src/components/HeroFlutter.astro`, limited to the flag by `flutterMask` in `src/pages/index.astro`). It starts only after the page has loaded and the browser is
idle, never delays the content, pauses when off screen or in a background tab, and is skipped with
`prefers-reduced-motion`, Save-Data or without WebGL – the static photo is always there underneath.

**To turn it off**, set `HERO_FLUTTER = false` in `src/lib/nav.ts`.
