// @ts-check
// The "Update data" workflow runs these scripts on bare Node 22 before (or without) `npm ci`
// (.github/workflows/update.yml), so nothing they import, directly or through other modules, may
// come from node_modules: only Node built-ins (node:…) and the repository's own files.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const ENTRIES = ["gate.mjs", "media/due.mjs", "media/update.mjs", "phm/update.mjs", "data-changed.mjs"];

/** Static and dynamic import specifiers of a module (type-only JSDoc imports are comments and do not count). */
const importsOf = (/** @type {string} */ file) => {
  const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [...code.matchAll(/\bimport\s+(?:[^"'()]*?\s+from\s+)?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1] ?? m[2] ?? "");
};

/** Every bare (package) specifier reachable from a module. */
const packagesFrom = (/** @type {string} */ entry) => {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Set<string>} */
  const packages = new Set();
  const visit = (/** @type {string} */ file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of importsOf(file)) {
      if (spec.startsWith(".")) visit(resolve(dirname(file), spec));
      else packages.add(spec);
    }
  };
  visit(resolve(SCRIPTS, entry));
  return [...packages];
};

describe("scripts the data workflow runs without npm ci", () => {
  it.each(ENTRIES)("%s imports only Node built-ins and repository files", (entry) => {
    expect(packagesFrom(entry).filter((p) => !p.startsWith("node:"))).toEqual([]);
  });

  it("would notice a package import", () => {
    expect(packagesFrom("gamestats/images.mjs")).toContain("sharp");
    expect(packagesFrom("update.mjs")).toContain("sharp");
  });
});
