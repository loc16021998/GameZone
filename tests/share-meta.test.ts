/**
 * What a shared link / message looks like in Facebook, Zalo and Messenger:
 *   - index.html: Open Graph + Twitter card, absolute urls, the real level count, no %TOKEN% left, the preview picture
 *     present (1200×630 PNG, < 300 kB, what chat apps accept)
 *   - every share message from the game ends with a valid link a friend can tap (it used to be missing from the daily
 *     summary, the level report on http, and a summary without a dare), Vietnamese text in the payload never breaks it
 * (The Web Share → clipboard → manual-copy fallbacks are covered in tests/level-summary.test.ts and friend-challenge.)
 */
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SITE_URL, fillHead, normalizeSiteUrl, OG_IMAGE, OG_IMAGE_H, OG_IMAGE_W } from '../src/config/site';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { challengeUrl, dailyUrl, gameUrl, parseChallengeInput } from '../src/systems/challenge-codec';
import { buildDaySharePayload, emptyDay } from '../src/systems/DailyUnluck';
import { reportText, type LevelReport } from '../src/systems/LevelReport';
import { buildSharePayload, type LevelSummary } from '../src/systems/LevelSummary';
import { setLang } from '../src/i18n';

const RAW = readFileSync('index.html', 'utf8');
const SITE = 'https://example.test/game/';
const built = fillHead(RAW, { siteUrl: SITE, levels: levelRegistry.count });
const meta = (attr: 'property' | 'name', key: string) => new RegExp(`<meta ${attr}="${key.replace(/[:]/g, '\\:')}" content="([^"]*)"`).exec(built)?.[1];

describe('index.html: the link preview (Open Graph / Twitter card)', () => {
  it('has every tag Facebook / Zalo / Messenger read, filled, with absolute urls', () => {
    expect(meta('property', 'og:type')).toBe('website');
    expect(meta('property', 'og:site_name')).toBe('Bình Tĩnh Nào, Cậu Bé!');
    expect(meta('property', 'og:locale')).toBe('vi_VN');
    expect(meta('property', 'og:url')).toBe(SITE);
    expect(meta('property', 'og:title')).toMatch(/^Bình Tĩnh Nào, Cậu Bé!/);
    expect(meta('property', 'og:image')).toBe(`${SITE}${OG_IMAGE}`);
    expect(meta('property', 'og:image:secure_url')).toBe(`${SITE}${OG_IMAGE}`);
    expect([meta('property', 'og:image:width'), meta('property', 'og:image:height')]).toEqual([String(OG_IMAGE_W), String(OG_IMAGE_H)]);
    expect(meta('property', 'og:image:alt')!.length).toBeGreaterThan(10);
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('name', 'twitter:image')).toBe(`${SITE}${OG_IMAGE}`);
    expect(built).toContain(`<link rel="canonical" href="${SITE}" />`);
    expect(built).toContain('<title>Bình Tĩnh Nào, Cậu Bé!</title>');
  });
  it('short, Vietnamese, the REAL level count (it said "40 màn" for 56 levels), no draft text, no token left', () => {
    const desc = meta('name', 'description')!;
    const ogDesc = meta('property', 'og:description')!;
    expect(desc).toContain(`${levelRegistry.count} màn`);
    expect(ogDesc).toContain(`${levelRegistry.count} màn`);
    expect(built).not.toMatch(/40 màn|%[A-Z_]+%|TODO|lorem/i);
    // what chat apps show before cutting: title ≤ 60, description ≤ 160
    expect(meta('property', 'og:title')!.length).toBeLessThanOrEqual(60);
    expect(ogDesc.length).toBeLessThanOrEqual(160);
    expect(desc.length).toBeLessThanOrEqual(170);
  });
  it('the boot / layout tags are untouched (portrait, safe area, no zoom)', () => {
    expect(built).toContain('viewport-fit=cover');
    expect(built).toContain('user-scalable=no');
    expect(built).toContain('<script type="module" src="/src/main.ts"></script>');
    expect(built.indexOf('og:image')).toBeLessThan(built.indexOf('</head>'));
  });
  it('a missing / relative SITE_URL never ships a broken preview', () => {
    expect(normalizeSiteUrl(undefined)).toBe(DEFAULT_SITE_URL);
    expect(normalizeSiteUrl('https://a.b/game')).toBe('https://a.b/game/');
    expect(() => normalizeSiteUrl('game/')).toThrow();
    expect(() => fillHead('<meta content="%NOPE%">', { siteUrl: SITE, levels: 1 })).toThrow(/%NOPE%/);
  });
  it('the preview picture exists in public/: a 1200×630 PNG under 300 kB', () => {
    const file = `public/${OG_IMAGE}`;
    const png = readFileSync(file);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([OG_IMAGE_W, OG_IMAGE_H]);
    expect(statSync(file).size).toBeLessThan(300 * 1024);
  });
});

// ---------------------------------------------------------------------------------------------- share messages
const isUrl = (s: string) => {
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && !/\s/.test(s);
  } catch {
    return false;
  }
};
/** every link of a message: valid, and the LAST thing on its line (chat apps link it reliably then) */
const linksOk = (text: string) => {
  const urls = text.match(/https?:\/\/\S+/g) ?? [];
  for (const u of urls) {
    expect(isUrl(u), u).toBe(true);
    const line = text.split('\n').find((l) => l.includes(u))!;
    expect(line.endsWith(u), `link not at the end of: ${line}`).toBe(true);
  }
  return urls;
};

describe('share messages always carry a tappable, valid link', () => {
  const BASE = 'https://example.test/game/';
  it('gameUrl / dailyUrl', () => {
    expect(gameUrl(BASE)).toBe(BASE);
    expect(dailyUrl(BASE)).toBe(`${BASE}?daily=1`);
    expect(isUrl(dailyUrl(BASE))).toBe(true);
  });
  it('the daily summary ("Độ nhọ hôm nay") now ends with a link that opens today\'s challenge (it had none)', () => {
    const text = buildDaySharePayload({ day: emptyDay('2026-12-07'), dateLabel: '07/12', streak: 2, excuse: 'Tại cái nút nó trơn', link: dailyUrl(BASE) }, UI_VI).text;
    const lines = text.split('\n');
    expect(lines[0]).toBe(`🧘 ${UI_VI.gameTitle}`);
    expect(lines.at(-2)).toBe(`📅 Thử độ nhọ hôm nay 👉 ${BASE}?daily=1`);
    expect(lines.at(-1)).toBe(UI_VI.hashtag);
    expect(linksOk(text)).toEqual([`${BASE}?daily=1`]);
  });
  it('a level summary without a dare still ends with the game link; with a dare, the dare link', () => {
    const S: LevelSummary = { levelNo: 5, levelTitle: 'Đập Muỗi Ban Đêm', outcome: 'fail', attempts: 3, fails: 6, title: null, newTitle: false, excuse: null, challenge: null } as unknown as LevelSummary;
    expect(linksOk(buildSharePayload(S, UI_VI, BASE).text)).toEqual([BASE]);
    const link = challengeUrl({ lvl: 5, fails: 6, target: 3, title: 'spiritual', ex: 'eb37' }, BASE);
    const withDare = buildSharePayload({ ...S, challenge: { code: 'BT-5-6-3-U3', target: 3, link } } as LevelSummary, UI_VI, BASE).text;
    expect(linksOk(withDare)).toEqual([link]);
    expect(withDare).not.toContain(`🎮`); // no second link
  });
  it('the level report ("📋") ends with exactly one link, on its own line', () => {
    setLang('vi');
    const r: LevelReport = { index: 27, id: '28-raise-hand', title: 'Giơ Tay Xin Đi Vệ Sinh Đúng Lúc Cô Đang Giảng Hay', mechanic: 'timing', cleared: false, fails: 12, nearMisses: 2, nho: 4, bao: 2, moments: ['#1 · 0:03 — trượt tay'], challenge: { code: 'BT-28-12-5-A2', target: 5, text: '', link: `${BASE}?c=BT-28-12-5-A2` } } as LevelReport;
    const text = reportText(r);
    expect(linksOk(text)).toEqual([`${BASE}?c=BT-28-12-5-A2`]);
    expect(text.split('\n')).toContain(`👉 ${BASE}?c=BT-28-12-5-A2`);
  });
  it('Vietnamese / emoji / quotes in the dare payload are percent-encoded: the link survives Zalo / Messenger / Facebook and decodes back', () => {
    const link = challengeUrl({ lvl: 28, fails: 99, target: 10, title: 'spiritual', ex: 'eb77' }, BASE);
    expect(isUrl(link)).toBe(true);
    expect(link).not.toMatch(/[\s"<>{}|\\^`\u0080-￿]/);
    // pasted back with the chat app's extra text around it
    expect(parseChallengeInput(`Ê thử cái này nè 😤 ${link} hihi`)).toMatchObject({ lvl: 28, fails: 99, target: 10 });
    // the hash form some apps produce (#c=…) and a trailing dot from a sentence still decode
    expect(parseChallengeInput(`${BASE}#c=BT-28-99-10-A2.`)).toMatchObject({ lvl: 28, fails: 99, target: 10 });
  });
  it('EN messages too', () => {
    const text = buildDaySharePayload({ day: emptyDay('2026-12-07'), dateLabel: '12/07', streak: 0, excuse: null, link: dailyUrl(BASE) }, UI_EN).text;
    expect(text).toContain(`📅 Try today's luck 👉 ${BASE}?daily=1`);
    linksOk(text);
  });
});

describe('the offline cache stays lean', () => {
  it('og-image.png (link previews only) and the install screenshots are not precached by the service worker', () => {
    const cfg = readFileSync('vite.config.ts', 'utf8');
    expect(cfg).toMatch(/globIgnores: \[[^\]]*'\*\*\/og-image\.png'/);
    expect(cfg).toMatch(/globIgnores: \[[^\]]*'\*\*\/screenshots\/\*\*'/);
  });
});

describe('the preview picture says the real level count', () => {
  it('scripts/og-image.html (what public/og-image.png is rendered from) names the current number of levels', () => {
    const tpl = readFileSync('scripts/og-image.html', 'utf8');
    expect(tpl, 'update the chip, re-render public/og-image.png').toContain(`${levelRegistry.count} màn`);
  });
});
