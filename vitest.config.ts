// Unit tests (npm test). Tests sit next to the code they test and are written in its language:
// TypeScript for src/ and functions/, JavaScript with `// @ts-check` for the Node scripts (type-checked
// by `tsc -p scripts` like the scripts themselves). Nothing outside the tests imports them, so the
// "Update data" workflow, which runs some scripts without `npm ci`, never needs vitest.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.{ts,mjs}", "functions/**/*.test.ts"],
    // Dates in the tests are Prague dates; pin the zone so local and CI runs agree.
    env: { TZ: "Europe/Prague" },
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "text", "html"],
      // The covered set: pure logic and data plumbing that can run without the Astro build.
      include: [
        "src/lib/format.ts",
        "src/lib/markdown.ts",
        "src/lib/old-site.ts",
        "src/lib/club-logos.ts",
        "src/lib/source-label.ts",
        "src/lib/external-links.mjs",
        "src/lib/identity.mjs",
        "src/lib/model.ts",
        "src/lib/competition.ts",
        "src/lib/current.ts",
        "src/lib/people.ts",
        "src/lib/stats.ts",
        "src/lib/season-files.ts",
        "src/lib/archive-rules.ts",
        "src/lib/gallery-sort.ts",
        "src/lib/report-description.ts",
        "src/lib/lang-redirect.ts",
        "src/i18n/routes.ts",
        "scripts/gamestats/**/*.mjs",
        "scripts/media/feeds.mjs",
        "scripts/phm/**/*.mjs",
        "scripts/lib/**/*.mjs",
        "functions/**/*.ts",
      ],
      exclude: [
        "**/*.test.*",
        "**/__fixtures__/**",
        // Downloads images and converts them with sharp: network and file system only, no logic to unit-test.
        "scripts/gamestats/images.mjs",
      ],
      // Not in the covered set, on purpose:
      // - Astro pages, layouts and components (src/pages, src/components): rendered and link-checked
      //   by `npm run build` (scripts/check-links.mjs), not unit-tested.
      // - Modules that need astro:content or astro:assets at import time (news.ts, archive.ts,
      //   gallery.ts, images.ts…): their pure rules live in archive-rules.ts and gallery-sort.ts.
      // - Generated files (src/pages/en/, .astro/) and the one-off migration (scripts/migrate/ and the
      //   archive tools), which ran once and is kept only for reference.
      // - The network and git entry scripts (update.mjs, gate.mjs, data-changed.mjs, media/update.mjs,
      //   media/due.mjs): thin wrappers around the tested modules, run by the "Update data" workflow
      //   every 15 minutes. phm/update.mjs is in the set for its helpers; its main() is not unit-tested.
      thresholds: {
        lines: 90,
        functions: 90,
        statements: 90,
        branches: 75,
        "src/**": { lines: 95, functions: 90, statements: 90, branches: 75 },
        "scripts/gamestats/**": { lines: 95, functions: 95, statements: 90, branches: 70 },
        "scripts/media/**": { lines: 95, functions: 95, statements: 95, branches: 85 },
        "scripts/lib/**": { lines: 90, functions: 90, statements: 90, branches: 75 },
        // main() (network + files) is about a third of the file.
        "scripts/phm/**": { lines: 60, functions: 70, statements: 55, branches: 50 },
        "functions/**": { lines: 95, functions: 95, statements: 95, branches: 90 },
      },
    },
  },
});
