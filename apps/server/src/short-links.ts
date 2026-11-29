/**
 * Short links the team shares: the LinkedIn post and the Instagram reel live on other sites, and these
 * addresses on this one answer a temporary redirect to them, so a target can change in one place.
 */
import type { Express } from 'express';

/** A path on this site and where its post lives. */
export const SHORT_LINKS: Readonly<Record<string, string>> = {
  '/demo-post': 'https://lnkd.in/p/g664qcDD',
  '/demo-reel': 'https://www.instagram.com/reel/DgVkR7by3tV/?hvrq=bTVhOGVraTRicDY5',
};

/** Temporary, so browsers ask again next time and a changed target takes effect at once. */
const REDIRECT_STATUS = 302;

/**
 * Registers one GET redirect per short link; call it before the web app's fallback.
 * @example
 * registerShortLinks(app); // GET /demo-post -> 302 https://lnkd.in/p/g664qcDD
 */
export function registerShortLinks(app: Express): void {
  for (const [path, target] of Object.entries(SHORT_LINKS)) {
    app.get(path, (_req, res) => {
      res.redirect(REDIRECT_STATUS, target);
    });
  }
}
