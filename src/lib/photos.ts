import { isStoredAssetUrl } from "./brand-assets";

// Which photo URLs the site will show. Owners upload to the Vercel Blob store (the only
// remote image host the CSP allows); the demo presets ship their photos in public/demo/.
// Anything else in the database is ignored rather than rendered, so a stray URL can never
// make a page load images from somewhere unexpected.

const DEMO_PHOTO = /^\/demo\/[a-z0-9-]+\/[a-z0-9-]+\.(?:jpg|webp)$/;

export function isPhotoUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return DEMO_PHOTO.test(url) || isStoredAssetUrl(url);
}

/** The first usable photo, if any. */
export function coverPhoto(urls: readonly (string | null | undefined)[]): string | null {
  return urls.find(isPhotoUrl) ?? null;
}
