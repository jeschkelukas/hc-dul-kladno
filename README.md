# HC Lány – club website

The website of **HC Lány**, an amateur ice hockey club from Lány near Rakovník (Czech Republic), where hockey has been played since the 1934/35 season – first on the castle pond, today in the **BNB Cup 2nd league** at the Rakovník ice rink.

**Website:** [https://hclany.cz](https://hclany.cz)

| Desktop, light | Desktop, dark |
| --- | --- |
| ![Home page: the last game on the team photo with score, periods and HC Lány scorers](docs/screenshots/home-light.webp) | ![Home page in the dark theme](docs/screenshots/home-dark.webp) |
| ![Home page match hub: next game with the form of both teams, the games after it, table and top scorers](docs/screenshots/home-games-light.webp) | ![Statistics: top scorers and the scoring table](docs/screenshots/stats-dark.webp) |
| ![Game detail with score, periods, a match fact and the goal timeline](docs/screenshots/match-light.webp) | ![Gallery: Winter Classic 2026 on top, then Instagram, Rajče, videos and albums](docs/screenshots/gallery-dark.webp) |
| ![Roster with player cards](docs/screenshots/roster-light.webp) | ![Club page: photos from the club's history](docs/screenshots/club-photos-dark.webp) |
| ![Player profile with birth year, stick hand, height and the career in HC Lány with concurrent PHM Cup seasons](docs/screenshots/player-light.webp) | ![Career outside HC Lány with club logos and PHM Cup seasons marked as concurrent](docs/screenshots/player-career-dark.webp) |
| ![Career with highlighted NHL seasons and all sources per row](docs/screenshots/player-nhl-light.webp) | ![Past seasons since 2004/05 with the placement chart](docs/screenshots/seasons-light.webp) |

| English home page | English standings |
| --- | --- |
| ![English home page, dark theme](docs/screenshots/home-en-dark.webp) | ![League table on the English site](docs/screenshots/standings-en-light.webp) |

| Mobile, light | Mobile, dark | Mobile, dark |
| --- | --- | --- |
| ![Home page on a phone](docs/screenshots/home-mobile-light.webp) | ![Home page on a phone, dark theme](docs/screenshots/home-mobile-dark.webp) | ![League table on a phone](docs/screenshots/standings-mobile-dark.webp) |
| ![English menu with the language and theme switches on a phone](docs/screenshots/menu-en-mobile-light.webp) | ![Player profile on a phone](docs/screenshots/player-mobile-dark.webp) | ![Game detail on a phone](docs/screenshots/match-mobile-dark.webp) |

## Features

- **Home page match hub**: the last game (or the game being played) as the main block on the team photo – score, periods, HC Lány scorers, links to the detail and the club's report; then the next game with the recent form of both teams and a countdown, the games after it, the table around HC Lány, top scorers, the Winter Classic block, the latest news, photos and videos.
- **Live scores** on match day – the score, periods and goals update in the page while the game is on.
- **Current season** from GameStats: schedule and results, league table with recent form, scoring and goalie statistics, match details with goal timeline, line-ups and match facts.
- **Past seasons since 2004/05**: schedules, tables, scoring and placements of every season (A/B teams and juniors separately), a chart of the club's league placements, tournaments. Seasons 2004/05 and 2005/06, goalie stats, rosters and result fixes come from the **club archive kept by the chairman**.
- **Player profiles** for current and former players: career in HC Lány season by season, game log, goalie stats, birth year, stick hand and height where publicly documented, and the **career outside the club** – club logos (period logos where they exist), highlighted NHL seasons, team honours, every source linked per row, and PHM Cup seasons played at the same time as HC Lány shown as concurrent under the HC Lány season.
- **News** with 460+ articles and match reports (most migrated from the old club website), filters and an RSS feed.
- **Club**: the club's history since 1934 with old team photos, documents, meeting minutes, partners, links; contact and committee on their own page.
- **Gallery**, top to bottom: Winter Classic 2026 (photos here, full album on Rajče), the club's Instagram, Rajče albums, YouTube videos, then 50+ photo albums from the old club website and the club archive with a lightbox (team albums last).
- **New albums and videos announce themselves**: once an hour the workflow reads the public Rajče and YouTube feeds; a new album or video is added to the gallery and gets a short news item („Nové fotky: …“ / „Nové video: …“). No API keys.
- **Czech and English**: the whole site in both languages (`/` and `/en/`), a CS/EN switch that keeps you on the same page, hreflang and a sitemap.
- **Privacy page** (`/soukromi/`, `/en/privacy/`): no cookies, no consent banner, cookieless Cloudflare Web Analytics, hosting, player data and visitors' rights.
- Light and dark theme (follows the system or a manual choice), mobile first, no cookies and no third-party tracking.
- **Accessible**: keyboard and screen readers (announced filter results and live goals, visible focus, 24 px targets, `lang` on Czech texts inside English pages), WCAG AA contrast in both themes (result and LIVE badges included), animations that stop within 5 s; checked with axe at 0 violations on the key pages in both themes and both languages.
- **Search and sharing**: canonical URLs on `hclany.cz`, hreflang, a sitemap and robots.txt from the build, titles and descriptions on every page, and link previews (Open Graph) with the page's own photo or the team photo.

## Technology

- **[Astro](https://astro.build)** – static site, no UI framework; only small vanilla-JS islands (theme switch, menu, sortable tables, countdown, live score, photo viewer, hero animation).
- **Type-checked everywhere, strict** (`noUncheckedIndexedAccess`): the site and the Pages Function are TypeScript; the Node scripts stay `.mjs` with `// @ts-check` and JSDoc types, because the data workflow runs some of them on plain Node without `npm ci`. `npm run typecheck` checks all three programs ([why and how](docs/architecture.md#typescript)).
- **Unit tests** with [Vitest](https://vitest.dev) – about 290 tests of the logic and of the GameStats parsers on saved real pages, V8 coverage with thresholds (about 95 % of lines of the covered set); see [Tests](#tests).
- **[Cloudflare Pages](https://pages.cloudflare.com)** (project `hc-lany`) – connected to this repository through the Git integration: builds every push to `main` (`npm run build` → `dist/`) and serves the site on **[hclany.cz](https://hclany.cz)** (`www` and `http://` redirect there); one Pages Function (`/api/live`) for live scores; response headers in `public/_headers` (the `hc-lany.pages.dev` addresses stay reachable but `noindex`), old URLs in `public/_redirects`. Visitor statistics with **Cloudflare Web Analytics**, which uses no cookies.
- **[GitHub Actions](https://docs.github.com/actions)** – the workflow **"CI"** (`.github/workflows/ci.yml`) runs `npm run typecheck`, `npm run test:coverage`, `npm run build` and the accessibility check `npm run test:a11y` for every code change; the workflow **"Update data"** (`.github/workflows/update.yml`) runs every 15 minutes (at :00, :15, :30 and :45, started by [cron-job.org](https://cron-job.org); an hourly GitHub schedule at :40 is the backup) and commits only real changes, so every state of the data is in git history:
  - **GameStats**, current season: a quick check of the public schedule, the full update only when something changed (and once a day for late corrections, rosters and player pages);
  - **Rajče and YouTube** feeds: once an hour;
  - **PHM Cup** stats of HC Lány players who also play there: once a day.

  The GitHub schedule alone is best effort (runs can start 5–20 minutes late or be skipped at busy times), so the 15-minute runs are started on time from outside: the free [cron-job.org](https://cron-job.org) job **"HC Lány web – update data"** sends a `workflow_dispatch` request to the GitHub API (`POST /repos/jeschkelukas/hc-lany-web/actions/workflows/update.yml/dispatches` with `{"ref":"main"}` and the headers `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Authorization: Bearer <token>`). The token is a fine-grained GitHub token limited to this repository with **Actions: write** only; it lives only in cron-job.org, never in this repository, and expires after a year (then create a new one and paste it into the job's `Authorization` header). Extra runs are harmless: the gate makes them cheap and runs queue instead of overlapping.

  ![cron-job.org job that starts the workflow every 15 minutes](docs/screenshots/cron-job-org.webp)
- **Data** from the public pages of [GameStats](https://mini.gamestats.cz/i/bnb-cup) (BNB Cup), the club's previous website (`hclany.estranky.cz`), the club archive and public hockey sources for careers outside the club.

```
GitHub Actions "Update data" (every 15 min) ── GameStats, Rajče/YouTube (hourly), PHM Cup (daily)
        └──▶ commit data/ to main only when it changed
push to main ──Git integration──▶ Cloudflare Pages: npm run build ──▶ static site + /api/live
```

### Why Cloudflare Pages and not Netlify

Both build the site on every push and serve it from a CDN. For this site Cloudflare Pages fits better:

| | Cloudflare Pages | Netlify |
| --- | --- | --- |
| Network | one of the largest CDNs; pages come from the nearest location | own, smaller CDN |
| Bandwidth on the free plan | no limit for static files | limited; accounts created since 2025 use monthly credits and a site is paused when they run out |
| Builds on the free plan | 500 a month | use credits too |
| Server functions | Pages Functions (Workers) at the edge: fast start, 100,000 requests a day free, 10 ms CPU per request | Netlify Functions (AWS Lambda): longer runs, background and scheduled functions, slower cold start |
| Extras | DNS, domains, firewall and DDoS protection, cookieless Web Analytics, R2, KV | forms without a backend, user login, deploy previews per branch, build plugins, split testing |

A photo-heavy static site with 460+ articles moves a lot of data, which costs nothing on Cloudflare; the one function (`/api/live`) is small and fits the Workers limits; and the domain's DNS is at Cloudflare too, so DNS, cache and hosting are in one place. Netlify would make sense for a site that needs forms, member login or long-running server jobs and fits its free credits. Prices and limits of both change; check them before choosing.

## Documentation

- [`docs/architecture.md`](docs/architecture.md) – how the data update, hosting, live scores, TypeScript, tests, the two languages and the limits of the free plans work.
- [`design-system/README.md`](design-system/README.md) – brand book, design tokens and components (the site's components carry the same names).
- [`docs/agentic-playbook.md`](docs/agentic-playbook.md) – how this website was built with AI coding agents, and a guide with a prompt kit for building the same kind of website for another club.
- **Brief for a new club** – one prompt to start an AI agent on the website and chronicle of another hockey club: you give it the domain and any historical material (an old website, chronicles, photos), it proposes the club's identity for your approval (mobile first, light and dark theme, the club's crest and colours), researches the history in the same public sources as HC Lány and reuses the HC Lány data on shared competitions, clubs and players. Czech: [`docs/prompts/new-club-brief.cs.md`](docs/prompts/new-club-brief.cs.md), English: [`docs/prompts/new-club-brief.en.md`](docs/prompts/new-club-brief.en.md).

## Run it locally

Requires Node 22+.

```sh
npm install
npm run dev              # http://localhost:4321
npm run build            # static site in dist/ (fails on a broken internal link)
npm run preview          # serve dist/
npm run data:update      # fresh data from GameStats
npm run cf:dev           # dist/ + the /api/live function via wrangler (no account needed)
```

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Everything typed: `astro check` plus `tsc` for the Node scripts (`scripts/`), the Pages Function (`functions/`) and its tests; see [docs/architecture.md](docs/architecture.md#typescript). |
| `npm run check` | Only the site part of it (`astro check`). |
| `npm test` | Unit tests (Vitest), about a second. |
| `npm run test:watch` | The tests again on every change. |
| `npm run test:coverage` | The tests with V8 coverage; fails below the thresholds in `vitest.config.ts` (CI runs this). |
| `npm run preview:live` | Build, then serve `dist/` with the `/api/live` function through wrangler. |
| `npm run data:gate` | Would the scheduled data update run now? Prints the reason. |
| `npm run tokens` | Regenerates the CSS custom properties from `design-system/tokens.json`. |
| `npm run links:external` | Checks every external link in `dist/`. |
| `npm run bench:fixtures`, `npm run bench:cpu` | Measures the CPU time of `/api/live` against real pages (it has to stay well under the 10 ms of the free plan). |
| `npm run migrate` | Re-runs the migration from the old website (slow and polite; not needed for normal work). |
| `npm run media:update` | Reads the Rajče and YouTube feeds; adds new albums / videos and their news items (once an hour in GitHub Actions). |
| `npm run phm:update` | Current-season PHM Cup stats of HC Lány players who also play there (`--dry-run` shows the changes; once a day in GitHub Actions). |
| `npm run gallery:check` | Compares the local photo albums with the originals on the old website. |
| `npm run i18n:routes` | Regenerates the English route twins in `src/pages/en/` after a page was added or renamed. |
| `I18N_MISSES=1 npm run build` | Lists data strings without an English translation in `notes/i18n-misses.txt`. |
| `npm run players` | Lists player names that might be the same person (decisions go to `data/players/identities.json`). |
| `npm run news:duplicates` | Lists news articles copied twice (same day and title, the same game, or the same text); how to merge them is in `scripts/news-duplicates.mjs`. |

## Tests

```sh
npm test                 # unit tests (Vitest), about a second
npm run test:watch       # re-run on every change
npm run test:coverage    # with coverage; fails below the thresholds in vitest.config.ts
npm run test:a11y        # accessibility of the built site (after npm run build), about 35 s
```

- **What is tested**: the logic where a bug would hurt – Czech/English formatting, the markdown renderer (escaping, safe
  links), old-website and cs↔en URL mapping, player identities, form, goals and periods of the current season, archive
  and gallery rules; the GameStats parsers on saved real pages (schedule, standings, scoring, match and player pages,
  the lean schedule of `/api/live`), the snapshot guards and the gate; the Rajče/YouTube feeds, the PHM Cup helpers and
  the `/api/live` function with a mocked network. Astro pages and components are checked by `npm run build` instead.
- **Accessibility**: `npm run test:a11y` (`scripts/a11y.mjs`) serves `dist/` locally and runs
  [axe-core](https://github.com/dequelabs/axe-core) in headless Chromium ([Playwright](https://playwright.dev)) on 17
  representative pages (home, games, standings, stats, roster, a player, a game, news, an article, gallery, an album,
  club, contact, privacy, past seasons, one past season, 404) in Czech and English, in light, dark (system) and dark
  (chosen in the theme switch) mode, with the WCAG 2.1 A and AA rules. Any violation fails it with the rule, the page
  and the elements. `npm run test:a11y -- /zapasy/ /en/` checks only the given paths. Once:
  `npx playwright install chromium`.
- **Where**: next to the code (`src/**/*.test.ts`, `scripts/**/*.test.mjs`, `functions/**/*.test.ts`); saved pages in
  `scripts/gamestats/__fixtures__/` and `scripts/media/__fixtures__/`. Details: [docs/architecture.md](docs/architecture.md#tests).
- **CI**: the workflow **"CI"** (`.github/workflows/ci.yml`) runs `npm run typecheck`, `npm run test:coverage`,
  `npm run build` and `npm run test:a11y` on every push to `main` and every pull request, except pure data commits of the "Update data" workflow.

## Repository layout

```
src/
  pages/              routes (Czech URLs: /zapasy/, /tabulka/, /statistiky/, /soupiska/, /sezony/, /aktuality/, /klub/…)
  pages/en/           English twins (/en/games/, /en/standings/…), generated by npm run i18n:routes
  i18n/               UI texts (cs.ts, en.ts), translations of data strings (data-en.ts), URL mapping
  components/         Astro components, named as in the design system
  lib/                data loading and view models
  content/news/       news articles (Markdown)
  content/news-en/    their English versions (same file name)
  assets/             images (optimised to AVIF/WebP at build time)
  styles/             tokens.css (generated) and global.css
data/
  gamestats/          current season from GameStats (written by the update)
  manual/             hand-edited data: fixtures, exhibition games, penalties, table corrections
  seasons/            past seasons, one file per season
  players/            player identity decisions, careers in other clubs, club logos, PHM Cup mapping
  club/  gallery/     club section and photo albums
scripts/              data update, GameStats parsers, migration, checks
functions/api/live.ts Pages Function for live scores
.github/workflows/    the scheduled data update ("Update data") and the checks of every code change ("CI")
design-system/        brand book, tokens, components, assets
public/               files served as they are (documents, redirects of old URLs)
```

## Editing content

- **Fixtures and exhibition games** of the current season: `data/manual/season-2026-27.json`; penalties and notes of a game: `data/manual/match-extras.json`.
- **News**: add a Markdown file to `src/content/news/` (frontmatter `title`, `date`, `category`, optional `cover`, `excerpt`, `match`). For the English site add a file with the same name to `src/content/news-en/` (`title`, optional `excerpt`); without it the English site shows the Czech text marked „Available in Czech only“.
- **Texts of the interface**: `src/i18n/cs.ts` and `src/i18n/en.ts`; a new data string that needs an English version goes to `src/i18n/data-en.ts`.
- **Club data**: `data/club/*.json`, documents in `public/dokumenty/`.
- **Hide an album or video** that appeared automatically: add its URL (or YouTube id) to `data/manual/media-hidden.json`.
- **Corrections of past tables**: `data/manual/table-fixes.json` and `data/manual/league-tables.json` (with sources).
- **Club archive (chairman)**: `data/manual/club-archive.json` holds seasons the old website never had (2004/05, 2005/06) and patches of migrated seasons (game fixes, rosters, goalie stats, team staff, birth years only), applied by `src/lib/season-files.ts` on top of `data/seasons/` so a re-migration keeps them; its photos are in `data/gallery/club-archive.json`. The source is not public and is cited as text (`"archiv-klubu"` → "archiv klubu (předseda)"), never as a link.
- **Player identities**: `data/players/identities.json` (`merge` / `separate`); careers in other clubs, birth year, stick hand and height: `data/players/external.json` (hockey data with a public source only); club logos for those careers: `data/players/club-logos.json` (files in `src/assets/clubs/`); PHM Cup players: `data/players/phm.json`.
- **Privacy page**: `data/club/soukromi.md` and `data/club/soukromi.en.md`.

`npm run build` must pass after every change (code changes: `npm run typecheck` and `npm test` too).

## Data sources and credits

- Current season statistics, player photos and team logos: [GameStats](https://mini.gamestats.cz/i/bnb-cup) (public pages, read politely every 15 minutes at most).
- Seasons 2004/05 and 2005/06 and corrections of migrated seasons: the club archive kept by the chairman (not public, cited as "archiv klubu").
- Past seasons, articles, documents and photos: the club's previous website `hclany.estranky.cz`, written by club members over many years.
- Past tables and placements: vysledky.com (formerly vysledky.lidovky.cz), the AMHL Slaný websites (amhl.info, amhl.estranky.cz), rhml.cz, the Central Bohemian ČSLH statistics and EliteProspects, vanished pages through the [Internet Archive](https://web.archive.org); every table and placement links its sources, and web addresses in notes are links.
- League tables 2024/25 and 2025/26: BNB Cup on LeagueRepublic (`https://bnbcup.leaguerepublic.com`).
- Photos: HC Lány club albums (Rajče), Winter Classic 2026.
- Careers in other clubs: public player pages of hokej.cz, EliteProspects, eurohockey.com, official league sites and the PHM Cup (its public stats API), linked on each row; club logos from the pages listed in `data/players/club-logos.json`.
- Fonts: Barlow and Barlow Condensed (SIL Open Font License); icons in the style of Lucide (ISC).

## License

- **Code** (everything except the content below): [MIT](LICENSE).
- **Content** – texts, photos, logo, documents and club data in `src/content/`, `src/assets/`, `data/`, `public/dokumenty/` and `design-system/assets/`: © Hokejový klub Lány, z.s., all rights reserved. Player photos and team logos from GameStats and the club logos in player careers belong to their owners. Please ask the club before reusing them: `hclany@seznam.cz`.
