# Crest

Code: `src/components/Crest.astro`.

The club crest as inline SVG: a shield split vertically coal | mine yellow with the crossed hammer and pick.

## Use

- `size` – width in px (height follows the 232:214 shield).
- `outline` – `always` (on coal: header from 900 px, footer), `dark` (only in the dark theme), `never` (light bars). The outline is a 1–2 px `#B9B4AA` ring so the coal half does not melt into a dark background.
- `label` – accessible name; without it the crest is decorative (`aria-hidden`).

## Rules

- Never recolour or stretch it; never put it on yellow.
- Minimum size 24 px (favicon uses the simplified mark from `src/assets/brand/mark.svg`).
