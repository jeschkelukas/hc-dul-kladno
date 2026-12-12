// Unit tests (npm test). Tests sit next to the code they test and are written in its language:
// TypeScript for src/, JavaScript with `// @ts-check` for the Node scripts (type-checked by
// `tsc -p scripts` like the scripts themselves). Nothing outside the tests imports them, so the
// "Careers refresh" workflow, which runs its script without `npm ci`, never needs vitest.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.{ts,mjs}"],
    // Dates in the tests are Prague dates; pin the zone so local and CI runs agree.
    env: { TZ: "Europe/Prague" },
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "text", "html"],
      // The covered set: pure logic and data plumbing that can run without the Astro build.
      include: [
        "src/lib/derive.ts",
        "src/lib/format.ts",
        "src/lib/lang-redirect.ts",
        "src/i18n/routes.ts",
        "scripts/lib/**/*.mjs",
        "scripts/careers/**/*.mjs",
      ],
      exclude: ["**/*.test.*"],
      // Not in the covered set, on purpose:
      // - Astro pages, layouts and components (src/pages, src/components): rendered and link-checked
      //   by `npm run build` (scripts/check-links.mjs), checked by axe (npm run test:a11y).
      // - Modules that need import.meta.glob, astro:content or astro:assets at import time (data.ts,
      //   news.ts, gallery.ts, images.ts, view.ts): their rules live in derive.ts.
      // - The one-off data import (scripts/import/), which ran once against the research files.
      // - The network fetchers of scripts/careers/ (fetchPlayers, fetchSeasonPhases …) are covered only
      //   through stubbed fetch; the PHM API calls are not unit-tested.
      thresholds: {
        lines: 85,
        functions: 85,
        statements: 85,
        branches: 75,
        "src/**": { lines: 95, functions: 95, statements: 90, branches: 80 },
        "scripts/careers/**": { lines: 75, functions: 75, statements: 75, branches: 65 },
      },
    },
  },
});
