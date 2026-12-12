# GameList

Code: `src/components/GameList.astro`.

A season's games: date and time, stage and round, the two teams (ours in 800 weight), the score box, the result badge and markers for report / photos / game sheet. The whole row links to the game page when it has one.

## Use

- `filters` adds chips Vše / Výhry / Remízy / Prohry / Doma / Venku (`aria-pressed`, plain JS; without JS everything shows).
- `compact` – no markers column (season pages).
