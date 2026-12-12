# HC Důl Kladno design system – „A · Šachta“

The visual language of the HC Důl Kladno archive website, approved by the owner as direction
**A · Šachta** (shaft). It is built from the club's crest and jersey: a shield split vertically into
coal black and mine yellow, with a crossed hammer and pick. The website in `src/` is built from this
folder; when the two differ, the code wins and this folder is updated.

| | |
| --- | --- |
| **Tokens** – the single source of colours, type, spacing, radii and shadows | [`tokens.json`](tokens.json) → `npm run tokens` → [`../src/styles/tokens.css`](../src/styles/tokens.css) |
| **Components** – one README per component, named like the code in `src/components/` | [`components/`](components/) |
| **Brand assets** – crest mark, favicons, link-preview image | `src/assets/brand/mark.svg`, `npm run brand` → `public/favicon*`, `public/og/default.png` |

## Brand book

### Tone

A chronicle, not a live club site. Quiet, factual, proud of 22 seasons of amateur hockey. Club texts
from the old website are quoted verbatim; everything the archive adds (summaries, notes, sources) is
short and plain. No countdowns, no „next game“, no partners wall.

### Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `mine-yellow` | `#FFB60F` | `#FFB60F` | Fills only: buttons, accents, the right half of every split, our standings row. **Never text on a light background.** |
| `coal` | `#0E0E10` | `#0E0E10` | Header bar, footer, bands, the left half of every split. |
| `surface` | `#F5F3EE` | `#0E0E10` | Page background (warm ice white / coal). |
| `surface-raised` | `#FFFFFF` | `#18181B` | Cards, tables, panels. |
| `ink` | `#111111` | `#F4F2EC` | Text. |
| `ink-muted` | `#5A5650` | `#A9A49A` | Secondary text (6.6:1 / 7.1:1). |
| `line` | `#E2DED6` | `#2A2A2E` | Hairlines and dividers. |
| `link` | `#7A4E00` | `#FFC94D` | Links (7.2:1 / 11.6:1). |
| `loss` | `#B3261E` | `#FF6B5E` | Loss badge (6.5:1 / 6.3:1). |

All text pairs meet WCAG 2.1 AA; `npm run test:a11y` checks every key page in light, dark (system)
and dark (chosen) mode, in Czech and English.

### Type

- **Montserrat 800/900** – headings, numbers, scores, navigation, eyebrows. Uppercase for the
  wordmark, nav, eyebrows and buttons. Self-hosted (`@fontsource/montserrat`); the Latin 900 file is
  preloaded.
- **Inter 400–700** – body text, tables, forms (`@fontsource/inter`).
- No third family. Numbers in tables use tabular figures.

### The split and the 50° angle

- **Vertical split coal | yellow** – the crest's idea, used for the score box (home | away), the
  match hero (left half coal, right half yellow), the player header, the season-timeline markers and
  the number tile of players without a photo.
- **50° accents** – the angle of the hammer and pick: the small parallelogram before section titles
  (`.dk-bar`), note bullets, the corner of the number tile, the tag shape.
- **Our row in yellow** – HC Důl Kladno's row in every standings table is filled mine yellow with coal
  text, in both themes.

### Shape and depth

Rounded cards and tables, radii 8–16 px (`radius-md` 10 px, `radius-lg` 16 px); pills for chips.
Shadows are soft and rare (featured game, facts strip, score box on the hero).

### Photos and portraits

- Portraits are **grayscale in lists** and turn colour on hover/focus; **colour in the profile
  header**. Without a photo, a big jersey-number tile (coal, yellow number, yellow 50° corner).
- Only photos the old website or the club archive published. No full birth dates, no weights, no
  personal contacts anywhere (see `notes/DECISIONS.md`).

### Crest

Inline SVG (`Crest.astro`). On dark backgrounds (coal bars, the dark theme) it gets a 1–2 px light
outline (`#B9B4AA`) so the coal half keeps its edge. Never recoloured, never placed on yellow.

### Theme and motion

- Theme switch **System / Light / Dark**, stored in `localStorage["dk-theme"]`, applied before first
  paint (no flash).
- Responsive website, not an app: below 900 px the navigation moves into a „Menu“ drawer.
- `prefers-reduced-motion` turns off transitions and the drawer animation.

## Components

See [`components/`](components/): Crest, SiteHeader, SiteFooter, ThemeSwitch, LangSwitch, ScoreBox,
ResultBadge, GameList, StandingsTable, SkaterTable, GoalieTable, StatsLegend, PlayerFace, PlayerCard,
PageHead, SeasonNav, SeasonTimeline, PlaceChart, SourceList, NoteList, NewsCard, AlbumCard, PhotoGrid,
Icon. Global utility classes (`dk-` prefix: `dk-container`, `dk-bar`, `dk-table`, `dk-chip`,
`dk-btn--accent` …) live in `src/styles/global.css`.

## Changing a token

1. Edit `tokens.json` (both themes where the token has two values).
2. `npm run tokens` regenerates `src/styles/tokens.css` (do not edit the CSS by hand).
3. `npm run build && npm run test:a11y` – contrast is checked on the built pages.
