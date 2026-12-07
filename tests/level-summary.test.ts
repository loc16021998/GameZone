/**
 * "Thẻ Tổng Kết Màn Chơi" + quick share:
 *   - buildSharePayload: level, Báo Thủ title, excuse, attempts / status, dare (VI + EN), length-safe
 *   - ShareSummaryController: Web Share → clipboard → legacy copy → failed; AbortError is silent;
 *     image share with render timeout / failure / file share / mobile sheet / desktop download; busy guard
 *   - the card on the fail, near-miss and win screens: right status / title / NEW chip / stats,
 *     Share and Retry are separate targets (Retry on finger down, Share tap-only and armed later)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
afterEach(() => vi.restoreAllMocks());
import { setLang } from '../src/i18n';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { buildSharePayload, clip, EXCUSE_MAX, outcomeOf, statusLabel, type LevelSummary } from '../src/systems/LevelSummary';
import type { LevelReport } from '../src/systems/LevelReport';
import { ShareSummaryController, type ShareEnv } from '../src/ui/ShareSummaryController';
import { closeShareSheet, summaryShareFlow } from '../src/ui/ShareSheet';
import { ExcuseOverlay, RETRY_LOCK_MS, type ExcuseInfo } from '../src/ui/ExcuseOverlay';
import { WinOverlay } from '../src/ui/WinOverlay';
import { SHARE_ARM_MS } from '../src/ui/SummaryCard';

const S = (o: Partial<LevelSummary> = {}): LevelSummary => ({
  outcome: 'fail',
  levelNo: 18,
  levelTitle: 'Cánh Cửa Của Sự Lễ Phép',
  title: { icon: '🔮', name: 'Báo Thủ Hệ Tâm Linh' },
  newTitle: false,
  excuse: 'Con chỉ định đi lấy cái bút thôi ạ.',
  attempts: 4,
  nearMisses: 2,
  fails: 9,
  challenge: { code: '7K2QX', link: 'https://example.test/?c=7K2QX' },
  ...o,
});

/** happy-dom has no 2D canvas: a no-op context (every method / property is a harmless stub) */
const noopCtx = (): CanvasRenderingContext2D =>
  new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : () => noopCtx()),
    set: (t, k, v) => ((t[k as string] = v), true),
  }) as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  setLang('vi');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => noopCtx()) as never);
});

// ====================================================================== payload
describe('buildSharePayload', () => {
  it('fail: level no + name, attempt #, lifetime fails, title, excuse, dare code + link, hashtag', () => {
    const { title, text } = buildSharePayload(S(), UI_VI);
    expect(title).toBe(UI_VI.gameTitle);
    expect(text).toContain('Màn 18 · Cánh Cửa Của Sự Lễ Phép');
    expect(text).toContain('lần thử #4');
    expect(text).toContain('9 lần thua');
    expect(text).toContain('🔮 Báo Thủ Hệ Tâm Linh');
    expect(text).toContain('“Con chỉ định đi lấy cái bút thôi ạ.”');
    expect(text).toContain('7K2QX');
    expect(text).toContain('https://example.test/?c=7K2QX');
    expect(text).toContain(UI_VI.hashtag);
    expect(text.startsWith(`🧘 ${UI_VI.gameTitle}`)).toBe(true);
  });
  it('near miss: "Suýt thành huyền thoại"', () => {
    const { text } = buildSharePayload(S({ outcome: 'near' }), UI_VI);
    expect(text).toMatch(/^😱 Màn 18/m);
    expect(text).toContain('suýt thành huyền thoại (lần thử #4)');
  });
  it('win: cleared after N tries + time; the most painful excuse', () => {
    const { text } = buildSharePayload(S({ outcome: 'win', time: 12.34, attempts: 7 }), UI_VI);
    expect(text).toContain('QUA MÀN sau 7 lần thử · ⏱ 12.3s');
    expect(text).toMatch(/^🏆 Màn 18/m);
  });
  it('a title unlocked by this attempt is bragged about', () => {
    expect(buildSharePayload(S({ newTitle: true }), UI_VI).text).toContain('(vừa mở khoá!)');
    expect(buildSharePayload(S({ newTitle: false }), UI_VI).text).not.toContain('vừa mở khoá');
  });
  it('optional parts disappear cleanly (no title, no excuse, no challenge); without a dare the game link stays', () => {
    const { text } = buildSharePayload(S({ title: null, excuse: null, challenge: null }), UI_VI, 'https://example.test/');
    expect(text).not.toMatch(/🏅|😤|⚔️/);
    // game, result, "🎮 Chơi thử 👉 link", hashtag: a friend can always open the game
    expect(text.split('\n')).toEqual([`🧘 ${UI_VI.gameTitle}`, expect.stringMatching(/^💀 Màn 18/), '🎮 Chơi thử 👉 https://example.test/', UI_VI.hashtag]);
    expect(text).not.toMatch(/undefined|null|NaN|\{|\}/);
    // no address known (e.g. a sandboxed page): the line is dropped, never "👉 " alone
    expect(buildSharePayload(S({ title: null, excuse: null, challenge: null }), UI_VI, '').text.split('\n')).toHaveLength(3);
  });
  it('English', () => {
    const { text } = buildSharePayload(S({ outcome: 'near' }), UI_EN);
    expect(text).toContain('Level 18');
    expect(text).toContain('almost a legend (attempt #4)');
    expect(text).toContain('Title: 🔮 Báo Thủ Hệ Tâm Linh');
    expect(text).toContain(UI_EN.hashtag);
  });
  it('a very long excuse is clipped; the message stays chat-sized', () => {
    const long = 'Con '.repeat(80).trim();
    const { text } = buildSharePayload(S({ excuse: long }), UI_VI);
    const line = text.split('\n').find((l) => l.startsWith('😤'))!;
    expect(line.length).toBeLessThanOrEqual(EXCUSE_MAX + 6);
    expect(line).toContain('…');
    expect(text.length).toBeLessThan(420);
    expect(clip('ngắn')).toBe('ngắn');
  });
  it('attempts below 1 never show "#0"', () => {
    expect(buildSharePayload(S({ attempts: 0 }), UI_VI).text).toContain('#1');
  });
  it('outcomeOf / statusLabel', () => {
    expect(outcomeOf(true, false)).toBe('win');
    expect(outcomeOf(true, true)).toBe('win');
    expect(outcomeOf(false, true)).toBe('near');
    expect(outcomeOf(false, false)).toBe('fail');
    expect(statusLabel('near', UI_VI)).toBe('Suýt thành huyền thoại');
  });
});

// ====================================================================== controller
const P = { title: 'T', text: 'hello' };
const abort = () => Object.assign(new Error('cancel'), { name: 'AbortError' });
const denied = () => Object.assign(new Error('no'), { name: 'NotAllowedError' });

function env(o: Partial<ShareEnv> = {}) {
  const calls = { share: [] as ShareData[], write: [] as string[], legacy: [] as string[], download: [] as string[] };
  const e: ShareEnv = {
    share: async (d) => void calls.share.push(d),
    canShare: () => true,
    writeText: async (t) => void calls.write.push(t),
    legacyCopy: (t) => (calls.legacy.push(t), true),
    mobile: true,
    download: (_b, n) => void calls.download.push(n),
    makeFile: (b, n) => new File([b], n, { type: 'image/png' }),
    ...o,
  };
  return { e, calls };
}

describe('ShareSummaryController.share', () => {
  it('Web Share available → shared (text + title), nothing copied', async () => {
    const { e, calls } = env();
    expect(await new ShareSummaryController(e).share(P)).toBe('shared');
    expect(calls.share).toEqual([{ title: 'T', text: 'hello' }]);
    expect(calls.write).toEqual([]);
  });
  it('no Web Share → clipboard', async () => {
    const { e, calls } = env({ share: null });
    expect(await new ShareSummaryController(e).share(P)).toBe('copied');
    expect(calls.write).toEqual(['hello']);
  });
  it('the user closes the share sheet (AbortError) → cancelled, silent, no copy', async () => {
    const { e, calls } = env({ share: async () => Promise.reject(abort()) });
    const c = new ShareSummaryController(e);
    expect(await c.share(P)).toBe('cancelled');
    expect(calls.write).toEqual([]);
    expect(c.message('cancelled')).toBe('');
  });
  it('share refused (NotAllowedError / TypeError) → falls back to the clipboard', async () => {
    for (const err of [denied(), new TypeError('bad data')]) {
      const { e, calls } = env({ share: async () => Promise.reject(err) });
      expect(await new ShareSummaryController(e).share(P)).toBe('copied');
      expect(calls.write).toEqual(['hello']);
    }
  });
  it('share throwing synchronously is handled too', async () => {
    const { e } = env({
      share: () => {
        throw denied();
      },
    });
    expect(await new ShareSummaryController(e).share(P)).toBe('copied');
  });
  it('clipboard rejected → legacy execCommand copy', async () => {
    const { e, calls } = env({ share: null, writeText: async () => Promise.reject(denied()) });
    expect(await new ShareSummaryController(e).share(P)).toBe('copied');
    expect(calls.legacy).toEqual(['hello']);
  });
  it('everything fails → failed (the UI then opens the manual-copy sheet)', async () => {
    const { e } = env({ share: null, writeText: null, legacyCopy: () => false });
    expect(await new ShareSummaryController(e).share(P)).toBe('failed');
    const { e: e2 } = env({
      share: null,
      writeText: null,
      legacyCopy: () => {
        throw new Error('x');
      },
    });
    expect(await new ShareSummaryController(e2).copy(P)).toBe('failed');
  });
  it('a second tap while the sheet is open → busy (no InvalidStateError)', async () => {
    let release!: () => void;
    const { e } = env({ share: () => new Promise<void>((r) => (release = r)) });
    const c = new ShareSummaryController(e);
    const first = c.share(P);
    expect(c.busy).toBe(true);
    expect(await c.share(P)).toBe('busy');
    release();
    expect(await first).toBe('shared');
    expect(c.busy).toBe(false);
  });
  it('messages: copied = "Đã sao chép lời thách đấu!"', () => {
    const c = new ShareSummaryController(env().e);
    expect(c.message('copied', UI_VI)).toBe('Đã sao chép lời thách đấu!');
    expect(c.message('shared', UI_VI)).toBe(UI_VI.shared);
    for (const o of ['cancelled', 'busy', 'sheet', 'failed'] as const) expect(c.message(o, UI_VI)).toBe('');
  });
});

describe('ShareSummaryController.shareImage', () => {
  const png = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
  afterEach(() => vi.useRealTimers());

  it('file share supported → shared with the PNG + caption', async () => {
    const { e, calls } = env();
    const r = await new ShareSummaryController(e).shareImage(P, async () => png(), 'card.png');
    expect(r.outcome).toBe('shared');
    expect((calls.share[0].files as File[])[0].name).toBe('card.png');
    expect(calls.share[0].text).toBe('hello');
  });
  it('cancelled image share → cancelled', async () => {
    const { e } = env({ share: async () => Promise.reject(abort()) });
    expect((await new ShareSummaryController(e).shareImage(P, async () => png(), 'a.png')).outcome).toBe('cancelled');
  });
  it('phone / in-app browser without file share → sheet (long-press to save), blob returned', async () => {
    const { e } = env({ canShare: () => false, mobile: true });
    const r = await new ShareSummaryController(e).shareImage(P, async () => png(), 'a.png');
    expect(r.outcome).toBe('sheet');
    expect(r.blob).toBeInstanceOf(Blob);
  });
  it('desktop without file share → download + copy the caption', async () => {
    const { e, calls } = env({ canShare: () => false, mobile: false });
    expect((await new ShareSummaryController(e).shareImage(P, async () => png(), 'a.png')).outcome).toBe('downloaded');
    expect(calls.download).toEqual(['a.png']);
    expect(calls.write).toEqual(['hello']);
  });
  it('download throwing / canShare throwing / no File constructor → still never stuck', async () => {
    const a = env({
      canShare: () => {
        throw new Error('x');
      },
      mobile: false,
      download: () => {
        throw new Error('blocked');
      },
    });
    expect((await new ShareSummaryController(a.e).shareImage(P, async () => png(), 'a.png')).outcome).toBe('sheet');
    const b = env({ makeFile: () => null, mobile: true });
    expect((await new ShareSummaryController(b.e).shareImage(P, async () => png(), 'a.png')).outcome).toBe('sheet');
  });
  it('no canvas / render failed → the text share takes over', async () => {
    for (const render of [async () => null, async () => Promise.reject(new Error('no canvas')), () => { throw new Error('sync'); }]) {
      const { e, calls } = env();
      const r = await new ShareSummaryController(e).shareImage(P, render as () => Promise<Blob | null>, 'a.png');
      expect(r.outcome).toBe('shared');
      expect(calls.share[0].files).toBeUndefined();
    }
  });
  it('a render that hangs is abandoned after the timeout (the UI never freezes)', async () => {
    vi.useFakeTimers();
    const { e, calls } = env();
    const c = new ShareSummaryController(e, { imageTimeoutMs: 1500 });
    const pending = c.shareImage(P, () => new Promise<Blob>(() => {}), 'a.png');
    expect(c.busy).toBe(true);
    await vi.advanceTimersByTimeAsync(1500);
    expect((await pending).outcome).toBe('shared');
    expect(calls.share[0].text).toBe('hello');
    expect(c.busy).toBe(false);
  });
});

describe('summaryShareFlow (UI glue)', () => {
  afterEach(() => {
    closeShareSheet();
    document.body.replaceChildren();
  });
  it('copied → toast "Đã sao chép lời thách đấu!"', async () => {
    const layer = document.body.appendChild(document.createElement('div'));
    const c = new ShareSummaryController(env({ share: null }).e);
    expect(await summaryShareFlow(layer, P, c)).toBe('copied');
    expect(layer.querySelector('.toast')?.textContent).toBe('Đã sao chép lời thách đấu!');
  });
  it('cancelled → no toast, no sheet', async () => {
    const layer = document.body.appendChild(document.createElement('div'));
    const c = new ShareSummaryController(env({ share: async () => Promise.reject(abort()) }).e);
    await summaryShareFlow(layer, P, c);
    expect(layer.querySelector('.toast')).toBeNull();
    expect(layer.querySelector('.share-sheet')).toBeNull();
  });
  it('failed → the manual-copy sheet with the text selected-able', async () => {
    const layer = document.body.appendChild(document.createElement('div'));
    const c = new ShareSummaryController(env({ share: null, writeText: null, legacyCopy: () => false }).e);
    await summaryShareFlow(layer, P, c);
    expect(layer.querySelector<HTMLTextAreaElement>('.share-sheet textarea')?.value).toBe('hello');
  });
});

// ====================================================================== the card on screen
let now = 1000;
const press = (b: Element, type: string) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 }));
const tap = (b: Element) => {
  press(b, 'pointerdown');
  press(b, 'pointerup');
};

const failInfo = (o: Partial<ExcuseInfo> = {}): ExcuseInfo => ({
  title: 'Toang!',
  excuse: 'Con chỉ định đi lấy cái bút thôi ạ.',
  pity: null,
  streakLine: 'lần thử #4',
  nearHook: null,
  failLine: 'Đã thua 9 lần',
  badge: '🔮 Báo Thủ Hệ Tâm Linh',
  near: false,
  mood: 'nervous',
  silliness: 1,
  frustration: 1,
  dexBadge: null,
  ...o,
});

describe('summary card on the fail / near-miss card', () => {
  let layer: HTMLElement;
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    layer = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('ordinary loss: status "Toang rồi!", the title, attempt #, near misses, lifetime fails; excuse stays the big quote', () => {
    const o = new ExcuseOverlay(layer);
    o.show(failInfo({ summary: S(), onShare: () => {} }), () => {}, () => {});
    expect(layer.querySelector('.sum-status')?.textContent).toBe('💀 Toang rồi!');
    expect(layer.querySelector('.sum-title b')?.textContent).toBe('Báo Thủ Hệ Tâm Linh');
    expect(layer.querySelector('.sum-new')).toBeNull();
    const stats = layer.querySelector('.sum-stats')!.textContent!;
    expect(stats).toContain('Lần thử #4');
    expect(stats).toContain('2 pha suýt');
    expect(stats).toContain('9 lần thua');
    expect(layer.querySelector('blockquote')?.textContent).toContain('Con chỉ định đi lấy cái bút');
    // no duplicate: the title / attempt line moved from the meta line into the summary
    expect(layer.querySelector('.meta')?.textContent).toBe('Đã thua 9 lần');
    // the card can overflow on a short phone: it must be touch-scrollable (#stage * is touch-action: none)
    expect(layer.querySelector('.card.fail')?.classList.contains('scrollable')).toBe(true);
    o.hide();
  });

  it('near miss: "Suýt thành huyền thoại" + NEW chip when the title was unlocked by this attempt', () => {
    const o = new ExcuseOverlay(layer);
    o.show(failInfo({ near: true, summary: S({ outcome: 'near', newTitle: true, title: { icon: '😱', name: 'Chuyên Gia Suýt Thắng' } }), onShare: () => {} }), () => {}, () => {});
    expect(layer.querySelector('.sum')?.classList.contains('sum-near')).toBe(true);
    expect(layer.querySelector('.sum-status')?.textContent).toBe('😱 Suýt thành huyền thoại');
    expect(layer.querySelector('.sum-title')?.textContent).toContain('Chuyên Gia Suýt Thắng');
    expect(layer.querySelector('.sum-new')?.textContent).toBe('MỚI');
    o.hide();
  });

  it('no title yet → a teasing placeholder', () => {
    const o = new ExcuseOverlay(layer);
    o.show(failInfo({ summary: S({ title: null }) }), () => {}, () => {});
    expect(layer.querySelector('.sum-title.none')?.textContent).toContain('Chưa có danh hiệu');
    o.hide();
  });

  it('Retry and Share are separate targets: Retry fires on finger DOWN (armed 220 ms), Share needs a full tap after 600 ms', () => {
    const o = new ExcuseOverlay(layer);
    const retry = vi.fn();
    const share = vi.fn();
    o.show(failInfo({ summary: S(), onShare: share }), retry, () => {});
    const row = layer.querySelector('.sum-actions')!;
    const retryBtn = row.querySelector('.btn-retry')!;
    const shareBtn = row.querySelector('.btn-sum-share')!;
    expect(retryBtn).not.toBe(shareBtn);
    expect(retryBtn.contains(shareBtn) || shareBtn.contains(retryBtn)).toBe(false);
    // a thumb still hammering right after the loss: nothing fires
    tap(shareBtn);
    tap(retryBtn);
    expect(share).not.toHaveBeenCalled();
    expect(retry).not.toHaveBeenCalled();
    now += RETRY_LOCK_MS + 1;
    press(retryBtn, 'pointerdown');
    expect(retry).toHaveBeenCalledTimes(1);
    tap(shareBtn); // Retry is armed, Share not yet
    expect(share).not.toHaveBeenCalled();
    now += SHARE_ARM_MS;
    tap(shareBtn);
    expect(share).toHaveBeenCalledTimes(1);
    expect(retry).toHaveBeenCalledTimes(1); // sharing never retries
    o.hide();
  });

  it('a share already running ignores more taps on the button', async () => {
    const o = new ExcuseOverlay(layer);
    let release!: () => void;
    const share = vi.fn(() => new Promise<void>((r) => (release = r)));
    o.show(failInfo({ summary: S(), onShare: share }), () => {}, () => {});
    now += SHARE_ARM_MS + 1;
    const btn = layer.querySelector('.btn-sum-share')!;
    tap(btn);
    tap(btn);
    expect(share).toHaveBeenCalledTimes(1);
    expect(btn.classList.contains('busy')).toBe(true);
    release();
    await Promise.resolve();
    await Promise.resolve();
    expect(btn.classList.contains('busy')).toBe(false);
    o.hide();
  });

  it('first-run hook (no summary): the old plain card, no share button', () => {
    const o = new ExcuseOverlay(layer);
    o.show(failInfo({ badge: null }), () => {}, () => {});
    expect(layer.querySelector('.sum')).toBeNull();
    expect(layer.querySelector('.btn-sum-share')).toBeNull();
    expect(layer.querySelector('.btn-retry')).not.toBeNull();
    o.hide();
  });
});

describe('summary card on the win screen', () => {
  let layer: HTMLElement;
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    layer = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    document.body.replaceChildren();
  });
  const report: LevelReport = {
    index: 17,
    id: '18-polite-door',
    title: 'Cánh Cửa Của Sự Lễ Phép',
    mechanic: 'swipe',
    cleared: true,
    time: 6.4,
    best: 6.4,
    fails: 9,
    nearMisses: 2,
    nho: 3,
    bao: 2,
    moments: [],
    challenge: { code: '7K2QX', target: 5, text: 'dare' },
  };

  it('win: status "Qua màn!", title, attempts + time; Next / Share / Replay wired', () => {
    const w = new WinOverlay(layer);
    const next = vi.fn();
    const share = vi.fn();
    const replay = vi.fn();
    w.show(
      { title: 'Đỉnh!', badge: null, last: false, report, summary: S({ outcome: 'win', time: 6.4, attempts: 10, nearMisses: 0 }), onShare: share, onReplay: replay },
      next,
      () => {},
    );
    expect(layer.querySelector('.sum-status')?.textContent).toBe('🏆 Qua màn!');
    const stats = layer.querySelector('.sum-stats')!.textContent!;
    expect(stats).toContain('Lần thử #10');
    expect(stats).toContain('6.4s');
    expect(stats).not.toContain('pha suýt'); // 0 near misses on a win: hidden
    expect(stats).not.toContain('lần thua');
    const row = layer.querySelector('.sum-actions')!;
    expect(row.querySelector('.btn-retry.win')).not.toBeNull();
    expect(row.querySelector('.btn-sum-share')).not.toBeNull();
    now += 1000;
    press(row.querySelector('.btn-retry')!, 'pointerdown');
    expect(next).toHaveBeenCalledTimes(1);
    tap(row.querySelector('.btn-sum-share')!);
    expect(share).toHaveBeenCalledTimes(1);
    const replayBtn = [...layer.querySelectorAll('.sum-links button')].find((b) => b.textContent === '↻ Chơi lại')!;
    tap(replayBtn);
    expect(replay).toHaveBeenCalledTimes(1);
    w.hide();
  });

  it('the last level: no "levels" duplicate, replay still offered', () => {
    const w = new WinOverlay(layer);
    w.show({ title: 'x', badge: null, last: true, report, summary: S({ outcome: 'win', time: 3 }), onShare: () => {}, onReplay: () => {} }, () => {}, () => {});
    expect(layer.querySelectorAll('.sum-links button')).toHaveLength(1);
    w.hide();
  });
});

describe('summary actions: hit-box spacing (CSS regression)', () => {
  it('the pulsing primary button grows from its right edge, so the 18 px gap to Share never shrinks', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toMatch(/\.sum-actions \{[^}]*gap: 18px/);
    expect(css).toMatch(/\.sum-actions > \.btn-retry \{[^}]*transform-origin: 100% 50%/);
  });
});
