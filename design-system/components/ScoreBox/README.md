# ScoreBox

Code: `src/components/ScoreBox.astro`.

The split score box – the identity's main motif: home goals on the coal half, away goals on the mine-yellow half, always in the order of the score.

## Use

- Sizes `s` (lists, 28 px), `m` (36 px), `l` (match hero and featured game, 64 px).
- `annulled` – 2015/16 results: neutral sunken background, struck through, labelled „anulováno“.
- No score known: „–:–“ on the sunken background.

## Rules

- The coal half gets a hairline in the dark theme.
- Always labelled for screen readers (`role=img`, `aria-label` „11:7“).
