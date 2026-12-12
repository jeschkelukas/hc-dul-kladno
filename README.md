# HC Důl Kladno – club archive website

The historical website of **HC Důl Kladno**, an amateur ice hockey club from Kladno (Czech Republic)
founded in 1994 by players of the trade-union teams of the last coal mines. In black and yellow it
played 22 seasons of the Kladno district and the inter-district men's championship, won the district
title twice (2006/07, 2007/08), withdrew in November 2015 and said goodbye in August 2016. The club no
longer plays: this is its chronicle, rebuilt from the old hcdulkladno.cz website (2012–2016), its
database backup, game sheets, photos and public sources.

**Website:** `https://hcdulkladno.cz` (Cloudflare Pages)

| Desktop, light | Desktop, dark |
| --- | --- |
| ![Home page: hero „Kronika klubu“, key facts, the season timeline next to the featured game](docs/screenshots/home-1440-light.jpg) | ![Home page in the dark theme](docs/screenshots/home-1440-dark.jpg) |
| ![Game detail: split score hero, periods and the goal timeline from the game sheet](docs/screenshots/game-1440-light.jpg) | ![Player profile with the colour portrait on the yellow half](docs/screenshots/player-1440-dark.jpg) |
| ![Seasons 1994/95–2015/16 with the placement chart](docs/screenshots/seasons-1440-light.jpg) | ![Statistics 2014/15 with skaters and goalies](docs/screenshots/stats-1440-dark.jpg) |
| ![Standings 2014/15 with HC Důl Kladno's row in yellow](docs/screenshots/standings-1440-light.jpg) | ![English home page](docs/screenshots/home-en-1440-dark.jpg) |

| Mobile, light | Mobile, dark | Mobile, light | Mobile, dark |
| --- | --- | --- | --- |
| ![Home page on a phone](docs/screenshots/home-375-light.jpg) | ![Game detail on a phone](docs/screenshots/game-375-dark.jpg) | ![Games of 2013/14 with filters](docs/screenshots/games-375-light.jpg) | ![Chronicle on a phone](docs/screenshots/chronicle-375-dark.jpg) |

All 40 screenshots (10 pages × 375/1440 px × light/dark) are in `docs/screenshots/`
(`npm run screenshots`).

## Features

- **Season timeline** on the home page: every season from 1994/95 to 2015/16 with its placing and a
  key fact, newest first, each linking to the season.
- **Games** per season with filters (wins, draws, losses, home, away) and a page for every dated game:
  split score hero, periods, the **goal timeline from the game sheets** (time, scorer, assists, running
  score), our line-up (struck-out players marked), goalies, penalties, the original report with its
  author, photos and sources.
- **Standings** with HC Důl Kladno's row highlighted and the source under every table; **statistics**
  with the old website's full columns and legend (skaters' W/D/L computed from marked line-ups),
  all-time scoring.
- **Players**: 30 profiles with what the old website published (nickname, position, stick, height,
  birth year, portrait), seasons in the club, the game log from the sheets and the **career outside
  the club** for confirmed identities – the current season of those who still play (HC Lány, PHM Cup,
  RHML) refreshed daily.
- **Chronicle** (the club's history verbatim, seasons by decade, the end of the club with the farewell
  post) and **Club** (people, crest and colours, competition, venues, the old website).
- **News**: 15 match reports and 2 club articles, topic filters, RSS.
- **Gallery**: 13 albums, 813 photos, a keyboard- and swipe-friendly viewer.
- **Czech and English** (`/` and `/en/`): the whole interface, history and data texts in both
  languages; match reports stay in Czech.
- Light/dark theme (system default, no flash), responsive, **WCAG 2.1 AA** (axe, 0 violations on the key
  pages in both themes and languages), no cookies.
- Old hcdulkladno.cz URLs (`/match/detail/<id>`, `/stats/`, `/roster/` …) redirect to the new pages.

## Tech

- [Astro](https://astro.build) 7, static output, TypeScript strict, vanilla JS islands.
- Design system „A · Šachta“ in `design-system/` (tokens → `src/styles/tokens.css`, brand book,
  component READMEs). Montserrat + Inter, self-hosted.
- Vitest (unit tests with coverage thresholds), Playwright + axe-core (accessibility), a link checker
  and a sitemap generator run by the build.
- Cloudflare Pages (`public/_headers`, `public/_redirects`); a daily GitHub Actions workflow refreshes
  the careers of former players. Architecture: [`docs/architecture.md`](docs/architecture.md).

## Run it

Node per `.nvmrc`.

```sh
npm ci
npm run dev            # http://localhost:4321
npm run build          # astro build + sitemap + link check → dist/
npm run preview
npm run typecheck      # astro check + tsc for scripts/
npm run test:coverage  # unit tests
npm run test:a11y      # axe on the built site, light + dark, CS + EN (after build)
npm run screenshots    # docs/screenshots/ + horizontal-overflow check (after build)
npm run tokens         # design-system/tokens.json → src/styles/tokens.css
npm run i18n:routes    # regenerate the English page twins in src/pages/en/
npm run careers:update -- --dry-run   # what the daily careers refresh would change
```

## Data sources and credits

- The old **hcdulkladno.cz** website and its database backup (club archive, 2012–2016), its copies in
  the **Wayback Machine**, the club's scanned **game sheets** and photo folders.
- **vysledky.com** (results and tables 2011/12–2015/16), the **HC Lány** website and archive
  (head-to-head games since 2004/05), **Wikipedia** (placements), **Kladenský deník** (2015, summarised
  and linked only), the club's **Facebook** page.
- Careers outside the club: hokej.cz, hclany.cz, PHM Cup (HMS/Wootera public API), RHML (rhml.cz).
- Match reports were written by club members on the old website; authors are named where known.

## License

Code: MIT (see [`LICENSE`](LICENSE)). Content – texts, reports, photos, the crest and club data – ©
HC Důl Kladno and the respective authors/owners; ask through the club's Facebook page before reusing it.
