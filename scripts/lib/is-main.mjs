// @ts-check
// Whether a module is the script Node was started with (`node scripts/phm/update.mjs`) rather than
// imported (by the unit tests). Compares real paths: process.argv[1] keeps a symlinked path as typed
// (macOS /tmp → /private/tmp, a symlinked checkout), while import.meta.url is the resolved file.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** @param {string} path */
const real = (path) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

/**
 * @param {string} moduleUrl import.meta.url of the calling module
 * @param {string | undefined} [entry] the started script, process.argv[1] by default
 */
export const isMain = (moduleUrl, entry = process.argv[1]) => Boolean(entry) && real(fileURLToPath(moduleUrl)) === real(entry ?? "");
