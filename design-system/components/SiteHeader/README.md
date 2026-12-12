# SiteHeader

Code: `src/components/SiteHeader.astro`.

Sticky site header with the crest, the wordmark „HC DŮL KLADNO 1994–2016“ and the navigation.

## Use

- From 900 px: coal bar, Montserrat 800 uppercase nav items with a yellow 3 px underline on hover and for the current section (`aria-current`).
- From 1200 px the language and theme switches join the bar; below that they live in the menu and the footer.
- Below 900 px: light bar (dark in the dark theme) with a „Menu“ button that opens a full-width coal drawer (large Montserrat 900 links). Esc closes it, tabbing out of it closes it.

## Rules

- The wordmark is hidden between 900 and 1079 px so the nine nav items fit.
- Respect reduced motion: the drawer animation is off with `prefers-reduced-motion`.
