// Link-preview images (og:image): a photo cropped to 1200×630. Pages without a photo of their own
// share the 2012/13 team photo from the gallery (BaseLayout).
import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import team from "../assets/gallery/2013-02-24-tymove-foceni-2012-13/004.jpg";

/** Root-relative URL of the photo cropped to the 1200×630 preview; `position` is a sharp position ("top", "centre", "attention" = the most salient part). */
export const shareImage = async (src: ImageMetadata, position = "center"): Promise<string> =>
  (await getImage({ src, width: 1200, height: 630, fit: "cover", position, format: "jpg" })).src;

export const defaultShareImage = (): Promise<string> => shareImage(team, "centre");
