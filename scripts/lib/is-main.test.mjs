// @ts-check
import { mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { isMain } from "./is-main.mjs";

describe("isMain", () => {
  const dir = mkdtempSync(join(tmpdir(), "hc-lany-main-"));
  const script = join(dir, "update.mjs");
  writeFileSync(script, "");
  const link = join(dir, "link");
  symlinkSync(dir, link);

  it("is true for the started script", () => {
    expect(isMain(pathToFileURL(script).href, script)).toBe(true);
  });

  it("is true when the script was started through a symlinked path", () => {
    // Node resolves import.meta.url to the real file but keeps process.argv[1] as typed.
    expect(isMain(pathToFileURL(script).href, join(link, "update.mjs"))).toBe(true);
  });

  it("is false for an imported module or without a script", () => {
    expect(isMain(pathToFileURL(script).href, join(dir, "other.mjs"))).toBe(false);
    expect(isMain(pathToFileURL(script).href, undefined)).toBe(false);
    expect(isMain(import.meta.url)).toBe(false);
  });
});
