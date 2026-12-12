# ThemeSwitch

Code: `src/components/ThemeSwitch.astro`.

System / Light / Dark radio group stored in `localStorage["dk-theme"]`.

## Use

- The inline script in `BaseLayout` applies the choice before the first paint (no flash).
- `variant` – `band` on coal bars, `surface` on light surfaces.

## Rules

- System is the default and follows `prefers-color-scheme`.
