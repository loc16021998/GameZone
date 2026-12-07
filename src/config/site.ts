/**
 * What a link to the game shows when it is pasted in Facebook / Zalo / Messenger (Open Graph + Twitter card), and the
 * build-time filling of index.html. Used by vite.config.ts (build) and tests/share-meta.test.ts.
 *
 * Crawlers need ABSOLUTE urls (og:url, og:image): the public address comes from the SITE_URL env variable at build time
 * (`SITE_URL=https://example.com/game/ npm run build`), default: the GitHub Pages address of the repo.
 * The level count is counted from src/levels at build time, so the description never goes stale again.
 */
export const DEFAULT_SITE_URL = 'https://loc16021998.github.io/GameZone/';
export const OG_IMAGE = 'og-image.png';
export const OG_IMAGE_W = 1200;
export const OG_IMAGE_H = 630;

/** "https://x.y/game" → "https://x.y/game/" (crawlers resolve og:image against it) */
export function normalizeSiteUrl(raw: string | undefined): string {
  const s = (raw ?? '').trim() || DEFAULT_SITE_URL;
  if (!/^https?:\/\//i.test(s)) throw new Error(`SITE_URL must be an absolute http(s) URL, got "${s}"`);
  return s.endsWith('/') ? s : `${s}/`;
}

export function siteDescription(levels: number) {
  return {
    vi: `Game hài "tưởng dễ mà không dễ": ${levels} màn chơi 15 giây, cú lừa nào cũng có lý, thua là có lời bào chữa lầy lội. Chơi ngay trên điện thoại!`,
    en: `Looks easy. Isn't. ${levels} tiny levels, fair tricks, and an excuse for every loss.`,
  };
}

/** Replace the %TOKENS% of index.html. Throws if one is left (a broken preview must fail the build). */
export function fillHead(html: string, o: { siteUrl: string; levels: number }): string {
  const url = normalizeSiteUrl(o.siteUrl);
  const d = siteDescription(o.levels);
  const out = html
    .replaceAll('%SITE_URL%', url)
    .replaceAll('%OG_IMAGE_URL%', `${url}${OG_IMAGE}`)
    .replaceAll('%OG_IMAGE_W%', String(OG_IMAGE_W))
    .replaceAll('%OG_IMAGE_H%', String(OG_IMAGE_H))
    .replaceAll('%LEVEL_COUNT%', String(o.levels))
    .replaceAll('%DESCRIPTION%', d.vi.replace(/"/g, '&quot;'));
  const left = /%[A-Z_]+%/.exec(out);
  if (left) throw new Error(`index.html: unfilled ${left[0]}`);
  return out;
}
