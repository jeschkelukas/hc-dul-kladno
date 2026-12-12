// @ts-check
// External link fixes (data/manual/external-links.json): old URLs that now redirect are replaced by
// their target, hrefs that are not links at all are unlinked. Used at build time for data rendered
// by the site code, and by scripts/fix-links.mjs, which writes the fixes into the migrated files.
// Plain JavaScript with JSDoc types (checked by `npm run typecheck`) because Node scripts import it
// directly, without a TypeScript loader.
import data from "../../data/manual/external-links.json" with { type: "json" };

/** @type {Map<string, string>} */
const replace = new Map(Object.entries(data.replace ?? {}));
/** @type {Set<string>} */
const unlink = new Set(data.unlink ?? []);
/** @param {string} url */
const variants = (url) => [url, url.endsWith("/") ? url.slice(0, -1) : `${url}/`];

/**
 * Current URL for a possibly outdated external URL (unchanged when there is no fix).
 * @template {string | null | undefined} U
 * @param {U} url
 * @returns {U | string}
 */
export const fixUrl = (url) => {
  if (!url) return url;
  for (const v of variants(url)) {
    const target = replace.get(v);
    if (target !== undefined) return target;
  }
  return url;
};
/** @param {string} url */
export const isUnlinked = (url) => unlink.has(url);
