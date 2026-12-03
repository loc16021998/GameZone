/**
 * "Thách Đấu Bạn Bè" (friend challenge): codec, links, receiving a dare, the verdict, sharing.
 *   - ChallengePayload round trip (code + optional Báo Thủ title / excuse IDs); every input form a player may have
 *     (bare code, link, ?challenge=, #c=, a whole pasted chat message); empty / malformed / tampered → null
 *   - levels that don't exist in this build → no challenge (safe fallback)
 *   - the verdict: "Vượt Mặt Báo Thủ" vs "Cùng một hội Báo Thủ" vs still playing
 *   - sharing the dare: navigator.share, clipboard fallback ("Đã sao chép lời thách đấu!"), cancel, manual sheet
 *   - the receiving card: title, excuse, taunt, "NHẬN KÈO NGAY" (armed)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootParams, bootRoute } from '../src/core/BootRoute';
import { SafeStorage } from '../src/core/SafeStorage';
import { ALL_EXCUSES } from '../src/data/excuseBank';
import { setLang } from '../src/i18n';
import { UI_VI } from '../src/i18n/ui';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { ChallengeStore, challengeMessage, decodeChallenge, encodeChallenge, suggestTarget } from '../src/systems/Challenge';
import {
  challengeOutcome,
  challengeUrl,
  encodeChallengePayload,
  fromParams,
  MAX_INPUT,
  parseChallengeInput,
  resolveChallengeLevel,
  sanitizeExtras,
} from '../src/systems/challenge-codec';
import { excuseId } from '../src/systems/ExcuseDex';
import { ChallengeCard } from '../src/ui/ChallengeCard';
import { ShareSummaryController, type ShareEnv } from '../src/ui/ShareSummaryController';
import { closeShareSheet, summaryShareFlow } from '../src/ui/ShareSheet';

const BASE = 'https://game.example/app/';
const EX = excuseId(ALL_EXCUSES[3]);

beforeEach(() => {
  setLang('vi');
  localStorage.clear();
  SafeStorage.clearMemory('binh-tinh-nao/');
});

// ====================================================================== codec
describe('ChallengePayload codec', () => {
  it('round trip: code ↔ spec for many values (folder number, fails 0..999, target 1..99)', () => {
    for (const s of [{ lvl: 1, fails: 0, target: 1 }, { lvl: 6, fails: 12, target: 5 }, { lvl: 40, fails: 999, target: 99 }, { lvl: 38, fails: 7, target: 4 }]) {
      const code = encodeChallenge(s);
      expect(code).toMatch(/^BT-\d{1,2}-\d{1,3}-\d{1,2}-[0-9A-Z]{2}$/);
      expect(decodeChallenge(code)).toEqual(s);
      expect(parseChallengeInput(code)).toEqual(s);
    }
  });

  it('a link carries the title + excuse IDs and reads back exactly', () => {
    const p = { lvl: 3, fails: 9, target: 5, title: 'spiritual', ex: EX };
    const url = challengeUrl(p, BASE);
    expect(url).toBe(`${BASE}?c=${encodeChallenge(p)}&t=spiritual&x=${encodeURIComponent(EX)}`);
    expect(parseChallengeInput(url)).toEqual(p);
    expect(encodeChallengePayload({ lvl: 3, fails: 9, target: 5 }).query).toBe(`c=${encodeChallenge({ lvl: 3, fails: 9, target: 5 })}`);
  });

  it('accepts every form a player may paste: typed code, ?challenge=, #c=, a whole chat message, a mangled link', () => {
    const s = { lvl: 6, fails: 12, target: 5 };
    const code = encodeChallenge(s);
    const loose = code.toLowerCase().replace(/-/g, ' ');
    expect(parseChallengeInput(`  ${loose}  `)).toEqual(s);
    expect(parseChallengeInput(code.replace(/-/g, '_'))).toEqual(s);
    expect(parseChallengeInput(`${BASE}?challenge=${code}&t=almost`)).toEqual({ ...s, title: 'almost' });
    expect(parseChallengeInput(`${BASE}#c=${code}&x=${EX}`)).toEqual({ ...s, ex: EX });
    const msg = challengeMessage(s, 'Thả Diều', 6, { link: challengeUrl({ ...s, title: 'legend' }, BASE), titleName: '👑 Huyền Thoại', excuse: 'Gió thổi ngược' }).text;
    expect(parseChallengeInput(`Ê xem này 😂\n${msg}\nchơi đi`)).toEqual({ ...s, title: 'legend' });
    // a chat app broke the link (no query string left): the code line still works
    expect(parseChallengeInput(`Mình thua 12 lần\nMã thách đấu: ${code}\n👉 https://game.example/app/`)).toEqual(s);
  });

  it('empty / malformed / tampered → null (never throws)', () => {
    const code = encodeChallenge({ lvl: 6, fails: 12, target: 5 });
    for (const bad of ['', '   ', 'xin chào', 'BT-6-12-5', 'BT-6-12-0-AA', code.slice(0, -2) + (code.endsWith('ZZ') ? 'ZY' : 'ZZ'), code.replace('-12-', '-11-'), 'BT-123-1-1-AA', `${BASE}?c=`, `${BASE}?c=%E0%A4%A`])
      expect(parseChallengeInput(bad)).toBeNull();
    expect(parseChallengeInput(null)).toBeNull();
    expect(parseChallengeInput(42)).toBeNull();
    expect(parseChallengeInput(undefined)).toBeNull();
  });

  it('huge input: only the first 600 chars are read, fast', () => {
    const t0 = performance.now();
    expect(parseChallengeInput('BT-'.repeat(50_000))).toBeNull();
    expect(parseChallengeInput(`${'x'.repeat(MAX_INPUT)}${encodeChallenge({ lvl: 2, fails: 1, target: 2 })}`)).toBeNull();
    expect(performance.now() - t0).toBeLessThan(200);
  });

  it('extras are IDs from the game\'s own lists: unknown / injected values are dropped, the dare still works', () => {
    const code = encodeChallenge({ lvl: 2, fails: 3, target: 2 });
    expect(parseChallengeInput(`${BASE}?c=${code}&t=<script>alert(1)</script>&x=khong-co`)).toEqual({ lvl: 2, fails: 3, target: 2 });
    expect(sanitizeExtras({ title: 'rebel', ex: EX })).toEqual({ title: 'rebel', ex: EX });
    expect(sanitizeExtras({ title: 7, ex: 'x'.repeat(64) })).toEqual({});
  });

  it('levels: found by folder number in this build; out of range / unknown → null (safe fallback)', () => {
    const ids = levelRegistry.ids();
    expect(resolveChallengeLevel({ lvl: 6 }, ids)).toEqual({ levelIndex: ids.findIndex((i) => i.startsWith('06-')), levelId: ids.find((i) => i.startsWith('06-')) });
    expect(resolveChallengeLevel({ lvl: 40 }, ids)?.levelId).toBe('40-grand-finale');
    expect(resolveChallengeLevel({ lvl: 0 }, ids)).toBeNull();
    expect(resolveChallengeLevel({ lvl: 99 }, ids)).toBeNull();
    expect(resolveChallengeLevel({ lvl: 6 }, [])).toBeNull();
  });

  it('boot: ?c= / ?challenge= / #c= all open the challenge; the query wins over the hash', () => {
    const code = encodeChallenge({ lvl: 4, fails: 2, target: 2 });
    const other = encodeChallenge({ lvl: 5, fails: 1, target: 2 });
    const R = (search: string, hash = '') => bootRoute(bootParams(search, hash), { onboarded: false, levelCount: 40 });
    expect(R(`?c=${code}`)).toEqual({ kind: 'challenge', code });
    expect(R(`?challenge=${code}`)).toEqual({ kind: 'challenge', code });
    expect(R('', `#c=${code}&t=almost`)).toEqual({ kind: 'challenge', code });
    expect(R(`?c=${code}`, `#c=${other}`)).toEqual({ kind: 'challenge', code });
    expect(fromParams(bootParams('', `#c=${code}&t=almost`))).toEqual({ lvl: 4, fails: 2, target: 2, title: 'almost' });
    expect(fromParams(bootParams('?c=garbage'))).toBeNull();
    expect(R('', '#level-3')).toEqual({ kind: 'hook' }); // an unrelated hash does nothing
  });

  it('the challenge being played survives a reload with its extras; damaged extras are dropped', () => {
    const run = ChallengeStore.start({ lvl: 3, fails: 9, target: 5, title: 'spiritual', ex: EX });
    expect(run).toMatchObject({ attempts: 0, result: null, title: 'spiritual', ex: EX });
    expect(ChallengeStore.load()).toMatchObject({ lvl: 3, fails: 9, target: 5, title: 'spiritual', ex: EX });
    localStorage.setItem('binh-tinh-nao/challenge/v1', JSON.stringify({ ...run, title: { evil: 1 }, ex: 'y'.repeat(99) }));
    SafeStorage.clearMemory('binh-tinh-nao/');
    expect(ChallengeStore.load()).toMatchObject({ title: undefined, ex: undefined, lvl: 3 });
  });
});

// ====================================================================== the message
describe('the dare message', () => {
  it('has the level, the fails, the goal, the signed title, the excuse, the code and a link with the IDs', () => {
    const s = { lvl: 3, fails: 9, target: suggestTarget(9) };
    const m = challengeMessage(s, 'Bưng Phở Cho Ông', 3, { link: challengeUrl({ ...s, title: 'spiritual', ex: EX }, BASE), titleName: '🔮 Báo Thủ Hệ Tâm Linh', excuse: 'Tại tô phở nóng quá' });
    expect(m.text).toContain('"Bưng Phở Cho Ông" (màn 3) 9 lần');
    expect(m.text).toContain('≤ 5 lượt');
    expect(m.text).toContain('🏅 Người thách: 🔮 Báo Thủ Hệ Tâm Linh');
    expect(m.text).toContain('😤 “Tại tô phở nóng quá”');
    expect(m.text).toContain(`Mã thách đấu: ${m.code}`);
    expect(m.text).toContain(`👉 ${BASE}?c=${m.code}&t=spiritual&x=`);
    expect(m.link).toBe(challengeUrl({ ...s, title: 'spiritual', ex: EX }, BASE));
    // nothing optional → no empty lines
    const bare = challengeMessage({ lvl: 1, fails: 0, target: 1 }, 'Nút Nhút Nhát', 1).text;
    expect(bare).not.toMatch(/\n\n|undefined|null|Người thách|😤/);
  });
});

// ====================================================================== the verdict
describe('challengeOutcome: Vượt Mặt Báo Thủ vs Cùng một hội Báo Thủ', () => {
  const O = (won: boolean, receiverFails: number, challengerFails: number, attempts: number, target: number) => challengeOutcome({ won, receiverFails, challengerFails, attempts, target });
  it('cleared with fewer fails than the challenger → outplayed (also both flawless)', () => {
    expect(O(true, 2, 9, 3, 5)).toBe('outplayed');
    expect(O(true, 0, 0, 1, 1)).toBe('outplayed');
    expect(O(true, 6, 9, 7, 5)).toBe('outplayed'); // late for the "≤ 5 tries" goal, still fewer fails than them
  });
  it('cleared with as many / more fails → same club', () => {
    expect(O(true, 9, 9, 10, 5)).toBe('same_club');
    expect(O(true, 12, 9, 13, 5)).toBe('same_club');
    expect(O(true, 1, 0, 2, 1)).toBe('same_club');
  });
  it('not cleared: same club once you failed as often as them or ran out of tries; else still playing', () => {
    expect(O(false, 2, 9, 2, 5)).toBe('pending');
    expect(O(false, 5, 9, 5, 5)).toBe('same_club'); // out of tries
    expect(O(false, 9, 9, 9, 99)).toBe('same_club'); // as many fails as the challenger
    expect(O(false, 1, 0, 1, 1)).toBe('same_club');
    expect(O(false, NaN, 9, 0, 5)).toBe('pending');
  });
});

// ====================================================================== sharing the dare
describe('sharing a dare: Web Share → clipboard → manual copy', () => {
  const P = { title: 'Bình Tĩnh Nào, Cậu Bé!', text: 'dare text BT-6-12-5-K3' };
  let layer: HTMLElement;
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    closeShareSheet();
    document.body.replaceChildren();
  });
  const toast = () => layer.querySelector('.toast')?.textContent ?? '';

  it('navigator.share available → native sheet, "shared" toast', async () => {
    const share = vi.fn(async () => {});
    const writeText = vi.fn(async () => {});
    const r = await summaryShareFlow(layer, P, new ShareSummaryController({ share, writeText } as ShareEnv));
    expect(r).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: P.title, text: P.text });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('no navigator.share → clipboard + "Đã sao chép lời thách đấu!"', async () => {
    const writeText = vi.fn(async () => {});
    const r = await summaryShareFlow(layer, P, new ShareSummaryController({ share: null, writeText } as ShareEnv));
    expect(r).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(P.text);
    expect(toast()).toBe(UI_VI.copiedChallenge);
    expect(UI_VI.copiedChallenge).toBe('Đã sao chép lời thách đấu!');
  });

  it('the player closes the share sheet (AbortError) → silent, nothing copied, no error toast', async () => {
    const writeText = vi.fn(async () => {});
    const share = vi.fn(async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' });
    });
    const r = await summaryShareFlow(layer, P, new ShareSummaryController({ share, writeText } as ShareEnv));
    expect(r).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
    expect(toast()).toBe('');
  });

  it('share fails + clipboard denied + no legacy copy → the manual-copy sheet with the dare text', async () => {
    const r = await summaryShareFlow(
      layer,
      P,
      new ShareSummaryController({
        share: async () => {
          throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
        },
        writeText: async () => {
          throw new Error('denied');
        },
        legacyCopy: () => false,
      } as ShareEnv),
    );
    expect(r).toBe('failed');
    expect((layer.querySelector('.share-sheet textarea') as HTMLTextAreaElement | null)?.value ?? layer.querySelector('.share-sheet')?.textContent).toContain('BT-6-12-5-K3');
  });
});

// ====================================================================== the receiving card
describe('Thẻ Lời Khiêu Chiến (receiving a dare)', () => {
  let layer: HTMLElement;
  let clock = 1000;
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
    clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
  const press = (b: Element) => {
    const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    b.dispatchEvent(new PointerEvent('pointerup', o));
  };

  it('level, "thua 9 lần", the challenger\'s title + excuse, a taunt, the goal, "NHẬN KÈO NGAY" (armed 200 ms)', () => {
    const accept = vi.fn();
    const c = new ChallengeCard(layer);
    c.showIntro({ lvl: 3, fails: 9, target: 5 }, 3, 'Bưng Phở Cho Ông', null, { from: '🔮 Báo Thủ Hệ Tâm Linh', excuse: 'Tại tô phở nóng quá', taunt: 'Thua ít hơn 9 lần là cậu được quyền trêu cả tháng.' }, accept);
    const card = layer.querySelector('.challenge-card')!;
    expect(card.querySelector('.ch-intro')?.textContent).toBe('Một người bạn đã thua màn này 9 lần 😵');
    expect(card.querySelector('.ch-from')?.textContent).toBe('🏅 Từ 🔮 Báo Thủ Hệ Tâm Linh');
    expect(card.querySelector('.ch-excuse p')?.textContent).toBe('“Tại tô phở nóng quá”');
    expect(card.querySelector('.ch-taunt')?.textContent).toContain('trêu cả tháng');
    expect(card.querySelector('.ch-goal')?.textContent).toBe('Qua trong ≤ 5 lượt là thắng!');
    const btn = card.querySelector('.btn-retry')!;
    expect(btn.textContent).toBe('⚔️ NHẬN KÈO NGAY');
    press(btn); // the tap that opened the link: ignored
    expect(accept).not.toHaveBeenCalled();
    clock += 250;
    press(btn);
    expect(accept).toHaveBeenCalledTimes(1);
    expect(c.open).toBe(false);
  });

  it('a link without extras: no empty title / excuse blocks', () => {
    const c = new ChallengeCard(layer);
    c.showIntro({ lvl: 1, fails: 0, target: 1 }, 1, 'Nút Nhút Nhát', null, { from: null, excuse: null, taunt: 'x' }, vi.fn());
    expect(layer.querySelector('.ch-from')).toBeNull();
    expect(layer.querySelector('.ch-excuse')).toBeNull();
    expect(layer.querySelector('.ch-intro')?.textContent).toBe(UI_VI.chIntroZero);
    c.close();
  });

  it('the code box takes a whole pasted message (no 24-char limit any more)', () => {
    const c = new ChallengeCard(layer);
    c.showEntry(() => null);
    expect((layer.querySelector('.ch-input') as HTMLInputElement).maxLength).toBe(600);
    c.close();
  });
});

describe('the dare message on a phone chat (Zalo / Messenger)', () => {
  it.each(['vi', 'en'] as const)('%s: worst case (longest level title, 99 fails, a title, the longest excuse, a long site URL) stays short and pasteable', (lang) => {
    setLang(lang);
    const defs = levelRegistry.list();
    const i = defs.reduce((b, d, k) => (d.strings[lang].title.length > defs[b].strings[lang].title.length ? k : b), 0);
    const lvlTitle = defs[i].strings[lang].title;
    const longestEx = ALL_EXCUSES.reduce((a, e) => (e[lang].length > a[lang].length ? e : a));
    const s = { lvl: i + 1, fails: 99, target: 10 };
    const site = 'https://loc16021998.github.io/GameZone/';
    const m = challengeMessage(s, lvlTitle, i + 1, { link: challengeUrl({ ...s, title: 'spiritual', ex: excuseId(longestEx) }, site), titleName: '🔮 Báo Thủ Hệ Tâm Linh', excuse: longestEx[lang] });
    const lines = m.text.split('\n');
    expect(m.text.length).toBeLessThanOrEqual(MAX_INPUT); // pasting the whole message into "Nhập mã" still works
    // templates are ≤ 130 (challenge-lines.test); with the longest real level title the dare is ≤ 160 and starts with
    // the hook ("⚔️ Mình thua \"…\" 99 lần"), so a truncated chat preview still shows it
    expect(lines[0].length).toBeLessThanOrEqual(160);
    expect(lines[0]).toMatch(/^⚔️/);
    expect(lines.some((l) => l === `👉 ${m.link}`)).toBe(true); // the link alone on its line: tappable in every chat app
    expect(m.text).not.toMatch(/[!?]\.(?!\.)/);
    expect(parseChallengeInput(m.text)).toMatchObject(s); // the whole pasted message decodes
  });
});
