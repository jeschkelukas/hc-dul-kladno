# HC Lány design system

The visual language of the HC Lány website: colours from the club's jerseys and crest, typography, spacing, components and the rules for using them. The website in `src/` is built from it. The design documents are written in Czech, like the website.

| | |
| --- | --- |
| **Brand book** (tone, colours, type, layout, photos, logo, navigation) | [`brand-book.md`](brand-book.md) |
| **Tokens** (the single source of colours, type, spacing, radii, shadows) | [`tokens.json`](tokens.json) → [`tokens.css`](tokens.css) |
| **Components** (rule of use + standalone preview for each) | [`components/`](components/) |
| **Site structure** (pages, URLs, data sources) | [`web.md`](web.md) |
| **Club history** (source text for the history timeline) | [`historie.md`](historie.md) |
| **Original brief** that started the system | [`zadani-PROMPT.md`](zadani-PROMPT.md) |
| **Assets** (logo, selected photos, player portraits, sample data) | [`assets/`](assets/) |

## Online version

The interactive design system (foundations, every component in all states, page templates in light and dark mode, mobile and desktop) lives as a Claude artifact:

- Design system: `https://claude.ai/artifact/VnaUpUYeNELUBQhEndXyoZ` (private: the owner has to share it before others can open it)
- The two directions it started from: `https://claude.ai/artifact/YbHrfRJzC7dWYtkroPMfcD`

This folder is the versioned copy of it. When the two differ, this folder and the code win.

## Two directions, one chosen

The brief asked for two or three directions first. Two were drawn, each as a home page and a match detail on a phone, light and dark:

| | A – „Dres“ (chosen) | B – „Tradice“ |
| --- | --- | --- |
| Idea | A modern sports site in the colours of the home jersey | A proud club since 1934, built from the crest |
| Colours | Jersey yellow `#f5c518`, royal blue `#2f3f94`, crest navy; dark mode from the dark away jersey | Navy, castle cream, crest tricolour as a repeated motif; dark mode night blue with cream text and gold |
| Type | Barlow Condensed + Barlow | Big Shoulders Display + Archivo |
| Shapes | Rounded cards, photo with a dark gradient | Sharp corners, rules, poster type, shield-shaped opponent crests |

The club picked **A – Dres**. Some ideas from B stayed: the tricolour (as a small static accent), the blue duotone for player photos and the crest watermark.

## How the tokens reach the website

```
design-system/tokens.json          edit here (colour pairs carry a light and a dark value)
        │  npm run tokens          (scripts/tokens.mjs)
        ├──────────────► src/styles/tokens.css     CSS custom properties used by the site
        └──────────────► design-system/tokens.css  the same file, for the component previews
src/styles/global.css               shared classes (hl-btn, hl-chip, hl-table, hl-duo, hl-tricolor…)
src/components/*.astro              the components, named as in components/ (MatchCard, StandingsTable…)
```

- `:root` holds the light theme, `[data-theme="dark"]` and `prefers-color-scheme: dark` the dark one; the theme switch (System / Light / Dark) only sets `data-theme`.
- The generated CSS files are committed and never edited by hand.
- Component previews (`components/*/preview.html`) open straight from disk; they load `../../tokens.css` and `../bundle.css`.

## How to change the system

1. **A colour or spacing value**: edit `tokens.json`, run `npm run tokens`, check both themes (`npm run dev`, switch the theme in the header). Text colour pairs must keep WCAG AA contrast in both themes, with no exceptions (check with any contrast checker; the brand book lists the badge pairs).
2. **A rule** (how something is used): edit `brand-book.md` or the component's `README.md`, then the component in `src/components/`.
3. **A new component**: add `components/<Name>/README.md` (when to use it, when not, states) and a `preview.html`, then the `.astro` component with the same name.
4. Keep the online version in step if it is still being used for reviews.

## Changes since the online version (December 2026)

Decisions made while building the site, already written into the brand book and the component READMEs:

- **Result badges in dark mode**: white letters on mid-tone fills (win `#1a7f4f` 5.0:1, draw `#646a92` 5.2:1, loss `#cc2f24` 5.3:1, live `#d42c1f` 5.0:1), WCAG AA. The earlier lighter fills (`#4ccb8f`, `#a6abcb`, `#ff7a6b`, `#ff5c4d`, 2.0–3.1:1 with white) were a documented exception and are gone (December 2026).
- **Form column**: newest result on the left, marked only by a larger size (no white ring), older ones dimmed, hint „← nejnovější“, legend, every dot labelled and linked to the match.
- **Player photos**: blue duotone everywhere (in dark mode a neutral grey instead of blue), full colour on hover and keyboard focus through one shared class (`hl-duo-host`), full colour on touch screens; micro photos as in the old widgets (18×24 px in line-ups, 21×28 px in the timeline and tables, 3 px corners). No blue placeholder blocks: a silhouette for small sizes, the jersey number on a blue gradient with the crest watermark for cards.
- **News cards**: preview by type (mini scoreboard for match reports, date and time for training and club notices, a topic photo, or a text card); title underlined only on hover/focus.
- **Navigation**: Zápasy · Tabulka · Statistiky · Minulé sezóny · Soupiska · Aktuality · Galerie · O klubu · Kontakt (`src/lib/nav.ts`, the same items in the footer); no „Úvod“ item (the logo leads home). No bottom tab bar – a „Menu“ button below 900 px.
- **Competition names** from one place: „BNB Cup 1. liga“ (2021/22–2024/25), „BNB Cup 2. liga“ (2025/26 on).
- **No home/away filters**: every BNB Cup game is played at the Rakovník rink, so there are no „Doma/Venku“ filters; game logs show the opponent alone in the Soupeř column (team names cannot be declined automatically, so no „proti <soupeř>“); only games elsewhere (Winter Classic in Dobříš) show their venue. The compact „Další zápasy“ list on the home page follows the same rule: no „doma“ / „venku“, only the Winter Classic shows its label with the venue on a line under it.
- **Two languages**: the site is Czech and English. A component never hard-codes text – it takes it from `src/i18n/cs.ts` / `en.ts` (`useI18n()`); dates and numbers are formatted by locale (`cs-CZ`, `en-GB`). The language switch (`LangSwitch`) sits next to the theme switch in the header and in the mobile menu: flag + code, `aria-label` „Čeština“ / „English“. Abbreviations in English tables: GP, W, OTW, T, OTL, L, PTS.
- **Home page headline** (`LastMatchHero`): the last game – or the game being played – on the Winter Classic 2026 team photo: crests, the big score, result badge, periods, HC Lány scorers and a link to the detail; from 900 px the photo on the left and the score on the band on the right, below 720 px the photo on top and the score below it. Below it the next game (`NextMatch`, with both teams' form and a countdown) and the games after it (`UpcomingList`). Before the first game of a season the plain `Hero` with the next game takes its place. The optional cloth wave moves only the Lány flag in the photo.
- **Tricolour**: static, three equal thirds or a small accent, never like a progress bar.
