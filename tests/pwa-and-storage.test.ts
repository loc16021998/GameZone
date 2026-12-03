/**
 * Pre-playtest sweep, part 1 (unit level):
 *   - every localStorage store survives garbage, old / partial shapes and hostile values (falls back to defaults,
 *     never throws, never produces NaN / negative counters)
 *   - SafeStorage keeps the game alive when localStorage throws (private mode / blocked)
 *   - Updater: a new build is applied only on safe screens (never mid-level), at launch / in the background /
 *     from the menu pill; periodic + foreground update checks
 *   - the game state machine refuses illegal jumps (no stuck states), fuzzed
 *   - the PWA manifest + icons + head tags (portrait standalone, maskable, apple-touch-icon)
 */
import { existsSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameStateMachine, type GameState } from '../src/core/GameStateMachine';
import { Progress } from '../src/core/Progress';
import { SafeStorage } from '../src/core/SafeStorage';
import { BOOT_GRACE_MS, CHECK_MS, SAFE_STATES, Updater, canApplyUpdate } from '../src/core/Updater';
import { ChallengeStore } from '../src/systems/Challenge';
import { DailyStore, today } from '../src/systems/Daily';
import { ExcuseDex } from '../src/systems/ExcuseDex';
import { HallOfFame } from '../src/systems/HallOfFame';
import { Locker } from '../src/systems/Locker';
import { PlayMetrics } from '../src/systems/PlayMetrics';
import { Rhythm } from '../src/systems/Rhythm';
import { TitleStore } from '../src/systems/Titles';
import { WelcomeStore } from '../src/systems/WelcomeBack';
import { LineRotator } from '../src/systems/ChallengeLines';
import { Install } from '../src/core/Install';
import { EXCUSES } from '../src/data/excuses';

const KEYS = {
  progress: 'binh-tinh-nao/progress/v2',
  legacy: 'binh-tinh-nao/save/v1',
  dex: 'binh-tinh-nao/dex/v1',
  locker: 'binh-tinh-nao/locker/v1',
  hall: 'binh-tinh-nao/hall/v1',
  titles: 'binh-tinh-nao/titles/v1',
  daily: 'binh-tinh-nao/daily/v1',
  metrics: 'binh-tinh-nao/metrics/v1',
  rhythm: 'binh-tinh-nao/rhythm/v1',
  challenge: 'binh-tinh-nao/challenge/v1',
  welcome: 'binh-tinh-nao/welcome/v1',
};

/** raw strings written straight into localStorage */
const GARBAGE: string[] = [
  '{broken json',
  'null',
  '42',
  '"a string"',
  '[]',
  '[1,2,3]',
  'true',
  '{}',
  JSON.stringify({ version: 999, __proto__: { polluted: true } }),
  JSON.stringify({ unlocked: -5, fails: 'lots', best: [1], near: null, painful: 7, lang: 'xx', muted: 'yes', onboarded: 'no' }),
  JSON.stringify({ stats: { wins: 'NaN', fails: -3, near: 1e308 }, unlocked: 'x', equipped: 5, fresh: {} }),
  JSON.stringify({ records: { closest: { value: 'x' } }, fooledBy: [] }),
  JSON.stringify({ unlocked: [1, null, {}], active: 99, retryWins: Infinity, maxStreak: -1 }),
  JSON.stringify({ streak: -1, bestStreak: 'x', day: 5, bao: NaN, cleared: 'maybe', bestTime: -9 }),
  JSON.stringify({ levels: 'x', attempts: [{}], sessions: null }),
  JSON.stringify({ code: 'NOT-A-CODE', attempts: 'x' }),
  // later formats: daily v2, welcome, a challenge run with odd extras
  JSON.stringify({ version: 2, streak: { currentStreak: 'x', lastCompletedDateKey: '2026-02-30' }, days: { '2026-12-01': { fails: -1, daily: 'x' }, nope: 1 } }),
  JSON.stringify({ version: 2, streak: null, days: [] }),
  JSON.stringify({ lastShownAt: 'yesterday' }),
  JSON.stringify({ lvl: 3, fails: 9, target: 5, code: 'BT-3-9-5-ZZ', attempts: 2, result: null, title: { x: 1 }, ex: 9 }),
  JSON.stringify(Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`k${i}`, { n: 'x', worst: 'y' }]))),
];

/** build every store the game builds at launch, and touch the methods the game calls first */
function bootAll() {
  const p = new Progress();
  const dex = new ExcuseDex();
  const locker = new Locker(() => dex.found);
  const hall = new HallOfFame();
  const titles = new TitleStore();
  const daily = new DailyStore();
  const metrics = new PlayMetrics();
  const rhythm = new Rhythm();
  const ch = ChallengeStore.load();
  const welcome = new WelcomeStore();
  // the first calls of a session
  p.isUnlocked(0);
  p.recordFail('01-shy-button');
  p.recordWin('01-shy-button', 0, 3.2, 40);
  dex.record(EXCUSES[0], 0.5, '01-shy-button');
  void dex.found;
  void dex.percent;
  locker.bump({ fails: 1 });
  locker.check();
  hall.recordFail({ levelId: '01-shy-button', mode: 'normal', tag: 'x', elapsed: 1, remaining: 2, closeness: 0.5, taps: 3, streak: 1, ex: 'e' });
  daily.status(today());
  daily.recordPlay(today(), { won: false, near: true });
  metrics.export();
  rhythm.take(3);
  return { p, dex, locker, hall, titles, daily, metrics, ch, welcome };
}

const finiteNonNeg = (o: Record<string, unknown>) => Object.entries(o).filter(([, v]) => typeof v === 'number' && (!Number.isFinite(v) || v < 0));

describe('localStorage: every store survives bad saves', () => {
  beforeEach(() => localStorage.clear());

  it('a fresh install boots with defaults (new player → warm-up)', () => {
    const { p, dex, titles } = bootAll();
    expect(dex.found).toBe(1);
    expect(titles.unlocked).toEqual([]);
    expect(new Progress().data.onboarded).toBe(true); // a win was recorded above → counts as onboarded
    localStorage.clear();
    expect(new Progress().data.onboarded).toBe(false);
    expect(p.data.lang === 'vi' || p.data.lang === 'en').toBe(true);
  });

  it.each(GARBAGE.map((g, i) => [i, g]))('garbage #%i in EVERY key → boots, defaults, no NaN / negative counters', (_i, raw) => {
    for (const k of Object.values(KEYS)) localStorage.setItem(k, raw as string);
    let r!: ReturnType<typeof bootAll>;
    expect(() => (r = bootAll())).not.toThrow();
    expect(finiteNonNeg(r.locker.data.stats as unknown as Record<string, unknown>)).toEqual([]);
    expect(r.p.data.unlocked).toBeGreaterThanOrEqual(1);
    expect(['vi', 'en']).toContain(r.p.data.lang);
    expect(typeof r.p.data.muted).toBe('boolean');
    expect(r.titles.data.retryWins).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(r.titles.data.retryWins)).toBe(true);
    expect(Number.isFinite(r.dex.percent)).toBe(true);
    expect(r.ch === null || typeof r.ch.code === 'string').toBe(true);
    const d = r.daily.status(today());
    expect([d.streak, d.bestStreak, d.bao, d.day.attempts, d.day.fails].every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    expect(d.day.attempts).toBeGreaterThanOrEqual(1); // the play recorded at boot
    expect(Number.isFinite(r.welcome.lastShownAt) && r.welcome.lastShownAt >= 0).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined(); // no prototype pollution
  });

  it('an old save (missing fields added in later versions) keeps what it has and fills the rest', () => {
    localStorage.setItem(KEYS.progress, JSON.stringify({ version: 2, lang: 'en', fails: { '03-pho-delivery': 4 }, best: { '01-shy-button': 2.5 }, unlocked: 3 }));
    const p = new Progress();
    expect(p.data.lang).toBe('en');
    expect(p.fails('03-pho-delivery')).toBe(4);
    expect(p.isCleared('01-shy-button')).toBe(true);
    expect(p.data.near).toEqual({});
    expect(p.data.onboarded).toBe(true);
    expect(typeof p.data.haptics).toBe('boolean');
  });

  it('the v1 prototype save is migrated (language, sound, fails)', () => {
    localStorage.setItem(KEYS.legacy, JSON.stringify({ lang: 'en', muted: true, fails: { '02-class-nap': 7 } }));
    const p = new Progress();
    expect(p.data.lang).toBe('en');
    expect(p.data.muted).toBe(true);
    expect(p.fails('02-class-nap')).toBe(7);
  });

  it.each(GARBAGE.map((g, i) => [i, g]))('garbage #%i in the small keys (dare lines, install dismissal, debug) → defaults, never throws', (_i, raw) => {
    for (const k of ['binh-tinh-nao/lines/v1', 'binh-tinh-nao/install-dismissed', 'binh-tinh-nao/debug']) localStorage.setItem(k, raw as string);
    let lines!: LineRotator;
    expect(() => (lines = new LineRotator())).not.toThrow();
    for (const v of [lines.last('send_challenge'), lines.last('x')]) expect(v === null || (Number.isInteger(v) && v >= 0)).toBe(true);
    expect(() => lines.remember('send_challenge', 2)).not.toThrow();
    expect(['prompt', 'ios', 'none']).toContain(new Install().mode());
  });

  it('the install dismissal: hidden for 7 days, then back; a future timestamp (clock moved back) never hides it forever', () => {
    const KEY = 'binh-tinh-nao/install-dismissed';
    const dismissed = () => (new Install() as unknown as { dismissed: boolean }).dismissed;
    localStorage.setItem(KEY, String(Date.now() - 864e5));
    expect(dismissed()).toBe(true);
    localStorage.setItem(KEY, String(Date.now() - 8 * 864e5));
    expect(dismissed()).toBe(false);
    localStorage.setItem(KEY, String(Date.now() + 365 * 864e5));
    expect(dismissed()).toBe(false);
    localStorage.setItem(KEY, '"yesterday"');
    expect(dismissed()).toBe(false);
  });

  it('a corrupted value is kept aside for debugging, not silently lost', () => {
    localStorage.setItem(KEYS.progress, '{oops');
    new Progress();
    expect(localStorage.getItem(`${KEYS.progress}.corrupt`)).toBe('{oops');
  });
});

describe('SafeStorage when localStorage is blocked / full', () => {
  it('reads that throw → null (memory fallback), writes that throw → the game keeps running in memory', () => {
    const get = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const set = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const was = SafeStorage.persistent;
    try {
      expect(() => SafeStorage.read('binh-tinh-nao/progress/v2')).not.toThrow();
      expect(() => SafeStorage.write('binh-tinh-nao/x', { a: 1 })).not.toThrow();
      expect(SafeStorage.persistent).toBe(false); // the title screen then shows "progress won't be saved"
      let r!: ReturnType<typeof bootAll>;
      expect(() => (r = bootAll())).not.toThrow();
      // still works for this session (memory)
      r.p.recordFail('05-mosquito');
      expect(new Progress().fails('05-mosquito')).toBeGreaterThanOrEqual(1);
    } finally {
      get.mockRestore();
      set.mockRestore();
      SafeStorage.persistent = was;
    }
  });
});

// ====================================================================== Updater
function fakeUpdater() {
  let t = 1_000;
  const timers: { fn: () => void; ms: number }[] = [];
  let vis: (hidden: boolean) => void = () => {};
  const u = new Updater({ now: () => t, every: (fn, ms) => void timers.push({ fn, ms }), onVisibility: (fn) => (vis = fn) });
  const hooks: { need?: () => void; ready?: () => void } = {};
  const reg = { update: vi.fn(() => Promise.resolve()) };
  const updateSW = vi.fn(() => Promise.resolve());
  u.start((o) => {
    hooks.need = o.onNeedRefresh;
    hooks.ready = o.onOfflineReady;
    o.onRegisteredSW?.('sw.js', reg as unknown as ServiceWorkerRegistration);
    return updateSW;
  });
  let state = 'boot';
  u.attach(() => state);
  return {
    u,
    updateSW,
    reg,
    timers,
    advance: (ms: number) => (t += ms),
    setState: (s: string) => (state = s),
    newBuild: () => hooks.need?.(),
    offline: () => hooks.ready?.(),
    hide: () => vis(true),
    show: () => vis(false),
  };
}

describe('Updater: new test builds never reload mid-level', () => {
  it('safe screens are menu-like only', () => {
    for (const s of ['playing', 'fail_excuse', 'win']) expect(canApplyUpdate(s)).toBe(false);
    for (const s of SAFE_STATES) expect(canApplyUpdate(s)).toBe(true);
  });
  it('found at launch on the menu → applied at once (the tester opens the newest build)', () => {
    const f = fakeUpdater();
    f.setState('menu');
    f.newBuild();
    expect(f.updateSW).toHaveBeenCalledWith(true);
    expect(f.u.applied).toBe(true);
  });
  it('found at launch while the warm-up already runs → waits; applied later when backgrounded on a safe screen', () => {
    const f = fakeUpdater();
    f.setState('playing');
    f.newBuild();
    expect(f.updateSW).not.toHaveBeenCalled();
    f.hide(); // backgrounded mid-level: still not
    expect(f.updateSW).not.toHaveBeenCalled();
    f.setState('fail_excuse');
    expect(f.u.maybeApply('enter')).toBe(false);
    f.setState('level_select');
    f.hide();
    expect(f.updateSW).toHaveBeenCalledTimes(1);
  });
  it('found later (after the launch grace) → never forced: the menu offers a pill; tapping it applies', () => {
    const f = fakeUpdater();
    f.advance(BOOT_GRACE_MS + 1);
    f.setState('menu');
    f.newBuild();
    expect(f.updateSW).not.toHaveBeenCalled();
    expect(f.u.offer).toBe(true);
    f.setState('playing');
    expect(f.u.offer).toBe(false); // never shown / applied during play
    expect(f.u.apply()).toBe(false);
    f.setState('menu');
    expect(f.u.apply()).toBe(true);
    expect(f.updateSW).toHaveBeenCalledTimes(1);
    expect(f.u.apply()).toBe(false); // once
  });
  it('checks for a new build every 30 min and when the app comes back to the foreground', () => {
    const f = fakeUpdater();
    expect(f.timers.map((x) => x.ms)).toEqual([CHECK_MS]);
    f.timers[0].fn();
    f.show();
    expect(f.reg.update).toHaveBeenCalledTimes(2);
  });
  it('a failing reload keeps the offer; no service worker at all is harmless', async () => {
    const f = fakeUpdater();
    f.advance(BOOT_GRACE_MS + 1);
    f.updateSW.mockImplementationOnce(() => Promise.reject(new Error('net')));
    f.setState('menu');
    f.newBuild();
    expect(f.u.apply()).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(f.u.applied).toBe(false);
    const none = new Updater({ now: () => 0, every: () => {}, onVisibility: () => {} });
    expect(() =>
      none.start(() => {
        throw new Error('no SW');
      }),
    ).not.toThrow();
    expect(none.apply()).toBe(false);
  });
  it('offline-ready is reported (first install)', () => {
    const f = fakeUpdater();
    const changed = vi.fn();
    f.u.onChange = changed;
    f.offline();
    expect(f.u.offlineReady).toBe(true);
    expect(changed).toHaveBeenCalled();
  });
});

// ====================================================================== state machine fuzz
describe('GameStateMachine: no stuck or illegal states', () => {
  const STATES: GameState[] = ['menu', 'level_select', 'playing', 'fail_excuse', 'win', 'excuse_dex', 'locker'];
  it('5000 random jumps: illegal ones are refused, legal ones always land, it never throws', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const entered: GameState[] = [];
    const h = { enter: () => entered.push(fsm.state as GameState) };
    const fsm: GameStateMachine = new GameStateMachine({
      menu: h,
      level_select: h,
      playing: h,
      fail_excuse: h,
      win: h,
      excuse_dex: h,
      locker: h,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fsm.go('menu');
    for (let i = 0; i < 5000; i++) {
      const to = STATES[Math.floor(rnd() * STATES.length)];
      const from = fsm.state;
      const ok = (fsm.go as (s: GameState, p?: unknown) => boolean)(to, { index: 0, reason: { tag: 'x' }, near: false, fails: 1, nearHook: null, time: 1, newBest: false });
      expect(fsm.state).toBe(ok ? to : from);
    }
    // from anywhere there is a way back to the menu (no dead end)
    for (const s of STATES) {
      const f2 = new GameStateMachine({ menu: {}, level_select: {}, playing: {}, fail_excuse: {}, win: {}, excuse_dex: {}, locker: {} });
      f2.go('menu');
      if (s !== 'menu') (f2.go as (s: GameState, p?: unknown) => boolean)(s === 'fail_excuse' || s === 'win' ? 'playing' : s, { index: 0 });
      if (s === 'fail_excuse' || s === 'win') (f2.go as (s: GameState, p?: unknown) => boolean)(s, { reason: { tag: 'x' }, near: false, fails: 1, nearHook: null, time: 1, newBest: false });
      expect((f2.go as (s: GameState) => boolean)('menu') || f2.state === 'menu').toBe(true);
    }
    warn.mockRestore();
  });
});

// ====================================================================== PWA files
describe('PWA: manifest, icons, head', () => {
  const vite = readFileSync('vite.config.ts', 'utf8');
  const html = readFileSync('index.html', 'utf8');
  const png = (p: string) => {
    const b = readFileSync(p);
    expect(b.subarray(1, 4).toString()).toBe('PNG');
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  };
  it('portrait standalone, scope / start_url relative, colours, prompt-mode SW', () => {
    expect(vite).toMatch(/display: 'standalone'/);
    expect(vite).toMatch(/orientation: 'portrait'/);
    expect(vite).toMatch(/start_url: '\.\/'/);
    expect(vite).toMatch(/scope: '\.\/'/);
    expect(vite).toMatch(/theme_color: THEME/);
    expect(vite).toMatch(/background_color: BACKGROUND/);
    expect(vite).toMatch(/registerType: 'prompt'/);
    expect(vite).not.toMatch(/12 màn/);
  });
  it.each([16, 32, 96, 144, 192, 256, 384, 512])('icon-%i.png exists at its exact size', (s) => {
    expect(png(`public/icons/icon-${s}.png`)).toEqual({ w: s, h: s });
  });
  it('maskable 192 / 512 and the 180 px apple-touch-icon', () => {
    expect(png('public/icons/icon-maskable-192.png')).toEqual({ w: 192, h: 192 });
    expect(png('public/icons/icon-maskable-512.png')).toEqual({ w: 512, h: 512 });
    expect(png('public/icons/apple-touch-icon.png')).toEqual({ w: 180, h: 180 });
    expect(vite).toMatch(/purpose: 'maskable'/);
  });
  it('head: viewport-fit=cover, theme-color, iOS / Android web-app tags, touch icon', () => {
    expect(html).toMatch(/viewport-fit=cover/);
    expect(html).toMatch(/<meta name="theme-color" content="#ffcf5c"/);
    expect(html).toMatch(/apple-mobile-web-app-capable" content="yes"/);
    expect(html).toMatch(/mobile-web-app-capable" content="yes"/);
    expect(html).toMatch(/apple-mobile-web-app-status-bar-style/);
    expect(html).toMatch(/rel="apple-touch-icon" sizes="180x180" href="icons\/apple-touch-icon.png"/);
    for (const m of html.matchAll(/href="(icons\/[^"]+)"/g)) expect(existsSync(`public/${m[1]}`), m[1]).toBe(true);
  });
});
