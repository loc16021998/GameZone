/**
 * Level select + "Báo Thủ" header + playtest panel:
 *   - level cards: number, title, state (cleared / open / locked), fail badge ("Thua: 7 lần" / "Chưa thua pha nào"),
 *     the Dev/Test quick unlock never touches saved progress
 *   - the header follows the titles as the stats change (active title, n / 8, next title)
 *   - playtest summary: totals, near-miss rate, top failed levels, clear rate per level
 *   - "Reset dữ liệu test": wipes every game key (and nothing else), two taps to confirm
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Progress } from '../src/core/Progress';
import { SafeStorage } from '../src/core/SafeStorage';
import { setLang } from '../src/i18n';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { failBadge, GAME_PREFIX, levelCards, playtestSummary, resetTestData, titleSummary, type ProgressView } from '../src/systems/LevelBoard';
import { PlayMetrics } from '../src/systems/PlayMetrics';
import { collectTitleStats, TITLES, TitleStore, type TitleSources } from '../src/systems/Titles';
import { DevStats } from '../src/ui/DevStats';
import { LevelSelect, type LevelSelectHandlers } from '../src/ui/LevelSelect';
import { levelRegistry } from '../src/levels/LevelRegistry';

const DEFS = [
  { id: '01-a', mechanic: 'tap', title: 'Một' },
  { id: '02-b', mechanic: 'hold', title: 'Hai' },
  { id: '03-c', mechanic: 'swipe', title: 'Ba' },
  { id: '04-d', mechanic: 'tap', title: 'Bốn' },
];

/** 01 cleared (3 fails), 02 open (7 fails), 03 open (0 fails), 04 locked */
const view = (o: Partial<ProgressView> = {}): ProgressView => ({
  isCleared: (id) => id === '01-a',
  isUnlocked: (i) => i < 3,
  fails: (id) => ({ '01-a': 3, '02-b': 7 })[id] ?? 0,
  best: (id) => (id === '01-a' ? 4.25 : undefined),
  ...o,
});

beforeEach(() => {
  setLang('vi');
  localStorage.clear();
});

// ====================================================================== cards
describe('level cards', () => {
  it('state + lifetime fails per level', () => {
    const c = levelCards(DEFS, view());
    expect(c.map((x) => x.state)).toEqual(['cleared', 'open', 'open', 'locked']);
    expect(c.map((x) => x.fails)).toEqual([3, 7, 0, 0]);
    expect(c.map((x) => x.index)).toEqual([0, 1, 2, 3]);
    expect(c[0].best).toBe(4.25);
    expect(c[1].nho).toBeGreaterThan(c[0].nho);
  });
  it('fail badge: "Thua: 7 lần" / "Chưa thua pha nào" (and English)', () => {
    expect(failBadge(7, { failsN: UI_VI.lsFailsN, failsZero: UI_VI.lsFailsZero })).toBe('Thua: 7 lần');
    expect(failBadge(0, { failsN: UI_VI.lsFailsN, failsZero: UI_VI.lsFailsZero })).toBe('Chưa thua pha nào');
    expect(failBadge(1, { failsN: UI_EN.lsFailsN, failsZero: UI_EN.lsFailsZero })).toBe('Fails: 1');
  });
  it('Dev/Test quick unlock: locked → open, cleared stays cleared, the saved progress is untouched', () => {
    const p = new Progress();
    const before = JSON.stringify(p.data);
    const pv: ProgressView = { isCleared: (id) => p.isCleared(id), isUnlocked: (i) => p.isUnlocked(i), fails: (id) => p.fails(id), best: (id) => p.data.best[id] };
    const ids = levelRegistry.list().map((d) => ({ id: d.id, mechanic: d.mechanic, title: d.id }));
    expect(levelCards(ids, pv).filter((c) => c.state === 'locked').length).toBe(ids.length - 1);
    expect(levelCards(ids, pv, true).every((c) => c.state === 'open')).toBe(true);
    expect(JSON.stringify(p.data)).toBe(before);
    expect(localStorage.getItem('binh-tinh-nao/progress/v2')).toBeNull();
    expect(levelCards(DEFS, view(), true)[0].state).toBe('cleared');
  });
  it('bad fail values from an old / damaged save show as 0, never "NaN" or negative', () => {
    const c = levelCards(DEFS, view({ fails: (id) => ({ '01-a': NaN, '02-b': -4, '03-c': 2.7 })[id] ?? 0 }));
    expect(c.map((x) => x.fails)).toEqual([0, 0, 2, 0]);
  });
});

// ====================================================================== DOM
const handlers = (): LevelSelectHandlers & Record<string, ReturnType<typeof vi.fn>> =>
  ({ play: vi.fn(), back: vi.fn(), report: vi.fn(), titles: vi.fn(), dex: vi.fn(), stats: vi.fn(), daily: vi.fn(), toggleUnlockAll: vi.fn() }) as never;
const press = (b: Element) => {
  const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
  b.dispatchEvent(new PointerEvent('pointerdown', o));
  b.dispatchEvent(new PointerEvent('pointerup', o));
};
const head = (o = {}) => ({ totalFails: 10, unluckiest: 'Hai', titles: titleSummary([], null), testMode: false, unlockedAll: false, daily: { streak: 0, done: false, broken: false }, ...o });

describe('level select screen', () => {
  let layer: HTMLElement;
  let clock = 1000;
  /** the header / Test buttons arm 150 ms after the screen appears (no inertia taps) */
  const later = () => (clock += 200);
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
    clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('every card shows its number, title, state chip and fail badge', () => {
    const s = new LevelSelect(layer, handlers());
    s.show(levelCards(DEFS, view()), head());
    const cards = [...layer.querySelectorAll('.lvc')];
    expect(cards).toHaveLength(4);
    const txt = (i: number, sel: string) => cards[i].querySelector(sel)?.textContent ?? null;
    expect(txt(0, '.num')).toBe('1');
    expect(txt(0, '.lvc-title')).toBe('Một');
    expect(txt(0, '.lvc-state')).toBe('✔ Đã qua');
    expect(txt(0, '.fails')).toBe('💀 Thua: 3 lần');
    expect(txt(0, '.best')).toBe('⏱ 4.3s');
    expect(txt(1, '.lvc-state')).toBe('▶ Chưa qua');
    expect(txt(1, '.fails')).toBe('💀 Thua: 7 lần');
    expect(txt(2, '.fails')).toBe('😇 Chưa thua pha nào');
    expect(txt(3, '.lvc-state')).toBe('🔒 Khóa');
    expect(txt(3, '.fails')).toBeNull(); // locked: no stats
    expect(cards[1].querySelector('.lvc-play')?.getAttribute('aria-label')).toContain('Thua: 7 lần');
    s.hide();
  });

  it('open / cleared cards play their level; a locked one does nothing', () => {
    const h = handlers();
    const s = new LevelSelect(layer, h);
    s.show(levelCards(DEFS, view()), head());
    const plays = [...layer.querySelectorAll('.lvc-play')];
    press(plays[1]);
    press(plays[3]);
    expect(h.play).toHaveBeenCalledTimes(1);
    expect(h.play).toHaveBeenCalledWith(1);
    s.hide();
  });

  it('Báo Thủ header: no title yet → placeholder + 0/8 + the first title to aim for; buttons open titles / Excuse Book', () => {
    const h = handlers();
    const s = new LevelSelect(layer, h);
    s.show(levelCards(DEFS, view()), head());
    expect(layer.querySelector('.lst-txt b')?.textContent).toBe('Chưa có danh hiệu');
    expect(layer.querySelector('.lst-count small')?.textContent).toBe('🏅 0/8');
    expect(layer.querySelector('.lst-txt small')?.textContent).toContain('Tập Sự Cà Nhắc');
    const [titles, dex] = layer.querySelectorAll('.lst-actions button');
    const daily = layer.querySelector('.select-summary .ls-daily')!;
    press(titles); // too early: ignored
    expect(h.titles).not.toHaveBeenCalled();
    later();
    press(titles);
    press(dex);
    press(daily);
    expect(h.titles).toHaveBeenCalledTimes(1);
    expect(h.dex).toHaveBeenCalledTimes(1);
    expect(h.daily).toHaveBeenCalledTimes(1);
    s.hide();
  });

  it('the Test row only exists in Test mode; 5 quick taps on the title open the playtest panel', () => {
    const h = handlers();
    const s = new LevelSelect(layer, h);
    s.show(levelCards(DEFS, view()), head());
    expect(layer.querySelector('.ls-test')).toBeNull();
    const title = layer.querySelector('.topbar h2')!;
    for (let i = 0; i < 5; i++) title.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(h.stats).toHaveBeenCalledTimes(1);
    s.show(levelCards(DEFS, view(), true), head({ testMode: true, unlockedAll: true }));
    const [unlock, stats] = layer.querySelectorAll('.ls-test button');
    later();
    expect(unlock.textContent).toBe('🔒 Khóa lại');
    press(unlock);
    press(stats);
    expect(h.toggleUnlockAll).toHaveBeenCalledTimes(1);
    expect(h.stats).toHaveBeenCalledTimes(2);
    expect([...layer.querySelectorAll('.lvc-state')].map((e) => e.textContent)).not.toContain('🔒 Khóa');
    s.hide();
  });
});

// ====================================================================== the current title follows the stats
describe('Báo Thủ header follows the title system', () => {
  const SRC = (o: Partial<TitleSources['locker']> = {}, more: Partial<TitleSources> = {}): TitleSources => ({
    locker: { fails: 0, near: 0, fooled: 0, bonus: 0, finale: 0, ...o },
    currentStreak: 0,
    hallStreak: 0,
    excusesFound: 0,
    isCleared: () => false,
    dailyBestStreak: 0,
    ...more,
  });

  it('first loss → Tập Sự; 3 near misses → Chuyên Gia Suýt Thắng becomes the active title; the count and "next" move', () => {
    const store = new TitleStore();
    let t = titleSummary(store.unlocked, store.active);
    expect([t.active, t.owned, t.next?.id]).toEqual([null, 0, 'apprentice']);
    store.update(collectTitleStats(store, SRC({ fails: 1 })));
    t = titleSummary(store.unlocked, store.active);
    expect([t.active?.id, t.owned, t.next?.id]).toEqual(['apprentice', 1, 'almost']);
    store.update(collectTitleStats(store, SRC({ fails: 4, near: 3 })));
    t = titleSummary(store.unlocked, store.active);
    expect([t.active?.id, t.owned, t.next?.id]).toEqual(['almost', 2, 'button_victim']);

    // on screen
    const layer = document.body.appendChild(document.createElement('div'));
    const s = new LevelSelect(layer, handlers());
    s.show(levelCards(DEFS, view()), head({ titles: t }));
    expect(layer.querySelector('.lst-txt b')?.textContent).toBe('Chuyên Gia Suýt Thắng');
    expect(layer.querySelector('.lst-ic')?.textContent).toBe('😱');
    expect(layer.querySelector('.lst-count small')?.textContent).toBe('🏅 2/8');
    expect((layer.querySelector('.lst-bar i') as HTMLElement).style.width).toBe('25%');
    s.hide();
    document.body.replaceChildren();
  });

  it('a title picked by hand stays the shown one; everything owned → "Đủ bộ"', () => {
    const store = new TitleStore();
    store.update(collectTitleStats(store, SRC({ fails: 3, near: 3 })));
    store.setActive('apprentice');
    store.update(collectTitleStats(store, SRC({ fails: 9, near: 3, fooled: 3 })));
    expect(titleSummary(store.unlocked, store.active).active?.id).toBe('apprentice');
    const all = titleSummary(TITLES.map((x) => x.id), TITLES[7]);
    expect([all.owned, all.total, all.next]).toEqual([8, 8, null]);
  });
});

// ====================================================================== playtest summary
describe('playtest summary', () => {
  const ORDER = ['01-a', '02-b', '03-c', '04-d'];
  const L = (attempts: number, wins: number, fails: number, near = 0, playTime = 10) => ({ attempts, wins, fails, quits: attempts - wins - fails, near, playTime, winTime: 0, firstClearAt: wins ? 1 : 0, tags: {}, retries: 0 });

  it('totals, win rate, near-miss rate (near / fails), play time', () => {
    const s = playtestSummary({ '01-a': L(5, 1, 4, 2, 30), '02-b': L(10, 2, 8, 2, 50) }, ORDER);
    expect([s.attempts, s.wins, s.fails, s.near, s.playTime]).toEqual([15, 3, 12, 4, 80]);
    expect(s.winRate).toBeCloseTo(0.2);
    expect(s.nearRate).toBeCloseTo(4 / 12);
  });

  it('top failed levels: most fails first, ties → lower clear rate, then level order; only levels with fails; max 5', () => {
    const s = playtestSummary(
      { '03-c': L(4, 0, 4), '01-a': L(9, 1, 8), '02-b': L(8, 4, 4), '04-d': L(2, 2, 0), '00-hook': L(3, 1, 2) },
      ORDER,
    );
    expect(s.topFailed.map((r) => r.id)).toEqual(['01-a', '03-c', '02-b', '00-hook']);
    expect(s.topFailed[0]).toMatchObject({ fails: 8, index: 0 });
    expect(s.topFailed[1].clearRate).toBe(0);
    expect(s.topFailed[2].clearRate).toBe(0.5);
    const many = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`x${i}`, L(5, 0, i + 1)]));
    expect(playtestSummary(many, []).topFailed).toHaveLength(5);
  });

  it('clear rate per level, in level order, only levels that were played (not the warm-up)', () => {
    const s = playtestSummary({ '02-b': L(4, 1, 3), '01-a': L(2, 2, 0), '00-hook': L(1, 1, 0), '03-c': L(0, 0, 0) }, ORDER);
    expect(s.perLevel.map((r) => [r.id, r.clearRate])).toEqual([['01-a', 1], ['02-b', 0.25]]);
  });

  it('empty or damaged metrics → zeros, never NaN', () => {
    const e = playtestSummary({}, ORDER);
    expect([e.attempts, e.winRate, e.nearRate, e.topFailed.length]).toEqual([0, 0, 0, 0]);
    const bad = playtestSummary({ '01-a': { attempts: 'x', wins: NaN, fails: -2, near: Infinity, playTime: null } as never }, ORDER);
    expect(Number.isNaN(bad.winRate) || Number.isNaN(bad.nearRate)).toBe(false);
    expect([bad.attempts, bad.fails, bad.near]).toEqual([0, 0, 0]);
  });

  it('from real PlayMetrics records', () => {
    const m = new PlayMetrics();
    m.reset();
    m.record('02-b', 'fail', 3, 'x', true);
    m.record('02-b', 'fail', 2, 'x');
    m.record('02-b', 'win', 6);
    m.record('01-a', 'win', 4);
    const s = playtestSummary(m.data.levels, ORDER);
    expect([s.attempts, s.wins, s.fails, s.near]).toEqual([4, 2, 2, 1]);
    expect(s.nearRate).toBe(0.5);
    expect(s.topFailed[0]).toMatchObject({ id: '02-b', fails: 2 });
    expect(s.perLevel.find((r) => r.id === '02-b')!.clearRate).toBeCloseTo(1 / 3);
  });
});

// ====================================================================== reset test data
describe('reset test data', () => {
  it('removes every game key (incl. .corrupt backups), keeps other apps\' keys, the next boot is a new player', () => {
    const p = new Progress();
    p.recordFail('01-shy-button');
    p.setOnboarded();
    for (const k of ['dex/v1', 'titles/v1', 'locker/v1', 'metrics/v1', 'progress/v2.corrupt', 'debug']) localStorage.setItem(GAME_PREFIX + k, '{}');
    localStorage.setItem('another-app/token', 'keep me');
    const n = resetTestData();
    expect(n).toBe(7);
    expect(Object.keys({ ...localStorage }).filter((k) => k.startsWith(GAME_PREFIX))).toEqual([]);
    expect(localStorage.getItem('another-app/token')).toBe('keep me');
    expect(new Progress().data.onboarded).toBe(false);
  });
  it('blocked storage → 0, no throw; the memory copies can be cleared too', () => {
    expect(resetTestData(null)).toBe(0);
    const broken = { length: 1, key: () => { throw new Error('denied'); }, removeItem: () => {} };
    expect(resetTestData(broken)).toBe(0);
    // site data blocked: merely READING window.localStorage throws a SecurityError
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new DOMException('denied', 'SecurityError'); } });
    try {
      expect(resetTestData()).toBe(0);
    } finally {
      if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    }
    SafeStorage.write(GAME_PREFIX + 'x', 1);
    SafeStorage.clearMemory(GAME_PREFIX);
    localStorage.clear();
    expect(SafeStorage.read(GAME_PREFIX + 'x')).toBeNull();
  });
});

// ====================================================================== the panel
describe('playtest panel', () => {
  let layer: HTMLElement;
  let now = 1000;
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('shows wins / fails / near-miss rate and the most failed levels (by level number + title)', () => {
    const m = new PlayMetrics();
    m.reset();
    const ids = levelRegistry.ids();
    for (let i = 0; i < 6; i++) m.record(ids[4], 'fail', 2, 'x', i < 3);
    m.record(ids[4], 'win', 5);
    m.record(ids[0], 'fail', 1, 'x');
    m.record(ids[0], 'win', 3);
    const ds = new DevStats(layer, m, () => levelRegistry.list(), null, () => 0);
    ds.show();
    const tiles = [...layer.querySelectorAll('.ds-tile')].map((t) => t.textContent);
    expect(tiles).toContain('2thắng');
    expect(tiles).toContain('7thua');
    expect(tiles).toContain(`${Math.round((3 / 7) * 100)}%thua sát nút`);
    const rows = [...layer.querySelectorAll('.ds-top-row')].map((r) => r.textContent);
    expect(rows[0]).toMatch(/^5\. .+ · 💀 6 · qua 14%$/);
    expect(rows[1]).toMatch(/^1\. .+ · 💀 1 · qua 50%$/);
    ds.close();
  });

  it('"Reset dữ liệu test" needs a 2nd tap within 3 s; it then wipes once and locks', () => {
    const wipe = vi.fn(() => 12);
    const ds = new DevStats(layer, new PlayMetrics(), () => levelRegistry.list(), null, wipe);
    ds.show();
    const btn = layer.querySelector<HTMLButtonElement>('.ds-wipe')!;
    now += 400;
    press(btn);
    expect(wipe).not.toHaveBeenCalled();
    expect(btn.classList.contains('armed')).toBe(true);
    now += 3500; // too late: disarmed, this tap only re-arms
    press(btn);
    expect(wipe).not.toHaveBeenCalled();
    now += 500;
    press(btn);
    expect(wipe).toHaveBeenCalledTimes(1);
    expect(btn.textContent).toContain('12');
    expect(btn.disabled).toBe(true);
    ds.close();
  });
});

// ====================================================================== layout guard
describe('level grid CSS (regression: a card widened by its content made the list scroll sideways)', () => {
  it('columns are minmax(0, 1fr) and the list never scrolls horizontally', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/styles.css', 'utf8');
    const grid = css.slice(css.indexOf('.level-grid {'), css.indexOf('}', css.indexOf('.level-grid {')));
    expect(grid).toMatch(/grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
    expect(grid).toMatch(/overflow-x: hidden/);
    expect(css).toMatch(/\.lvc \{ min-width: 0; \}/);
  });
});
