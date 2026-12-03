/**
 * "Chào mừng quay lại" (WelcomeBack):
 *   - never for a first-time player, never for a short absence, never twice (session / 4 h / after a reload)
 *   - the right tier (short_break / multi_day / long_away) by calendar days, with the new-day rule
 *   - the right line (streak news first, a Báo Thủ title jab, else the tier) and the right action
 *     (today's Daily Troll Challenge if not done → the unfinished level → choose a level)
 *   - the "last seen" moment moves on after an interaction, so screen changes never bring it back
 *   - the card: tier class, big primary button (armed), "☰ Chọn màn" + "Bỏ qua · Vào Menu"
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { setLang } from '../src/i18n';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { PlayMetrics } from '../src/systems/PlayMetrics';
import {
  awayParts,
  evaluateWelcome,
  pickWelcomeLine,
  streakMood,
  tierFor,
  welcomeAction,
  WelcomeStore,
  WB_MIN_AWAY_MS,
  WB_REPEAT_MS,
  type DailyView,
  type LineBank,
  type WelcomeInput,
} from '../src/systems/WelcomeBack';
import { WelcomeCard } from '../src/ui/WelcomeCard';

const H = 3600e3;
/** local wall-clock moments (time-zone independent: built from local fields) */
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const base = (o: Partial<WelcomeInput>): WelcomeInput => ({ nowMs: at(1, 20), lastSeenAt: at(1, 10), onboarded: true, shownThisSession: false, lastShownAt: 0, ...o });

beforeEach(() => {
  setLang('vi');
  localStorage.clear();
  SafeStorage.clearMemory('binh-tinh-nao/');
});

// ====================================================================== when
describe('evaluateWelcome: when to show', () => {
  it('never for a first-time player (no previous visit) or before the warm-up is done', () => {
    expect(evaluateWelcome(base({ lastSeenAt: null }))).toEqual({ show: false, reason: 'first_time' });
    expect(evaluateWelcome(base({ onboarded: false }))).toEqual({ show: false, reason: 'not_onboarded' });
  });

  it('never for a short absence on the same day (below 4 h)', () => {
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 12), nowMs: at(1, 15, 59) }))).toMatchObject({ show: false, reason: 'too_short' });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 12), nowMs: at(1, 12, 5) }))).toMatchObject({ show: false, reason: 'too_short' });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 12), nowMs: at(1, 12) + WB_MIN_AWAY_MS }))).toMatchObject({ show: true, tier: 'short_break' });
  });

  it('a new calendar day counts after ≥ 1 h (but 23:50 → 00:20 is just a late night, no card)', () => {
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 23, 50), nowMs: at(2, 0, 20) }))).toMatchObject({ show: false, reason: 'too_short' });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 23, 30), nowMs: at(2, 0, 45) }))).toMatchObject({ show: true, tier: 'multi_day', days: 1 });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 22, 30), nowMs: at(2, 8) }))).toMatchObject({ show: true, tier: 'multi_day' });
  });

  it('tiers by calendar days: same day → short_break, 1–6 → multi_day, ≥ 7 → long_away', () => {
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 8), nowMs: at(1, 21) }))).toMatchObject({ tier: 'short_break', days: 0 });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 8), nowMs: at(4, 9) }))).toMatchObject({ tier: 'multi_day', days: 3 });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 8), nowMs: at(7, 23) }))).toMatchObject({ tier: 'multi_day', days: 6 });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 8), nowMs: at(8, 9) }))).toMatchObject({ tier: 'long_away', days: 7 });
    expect(evaluateWelcome(base({ lastSeenAt: new Date(2025, 0, 1).getTime(), nowMs: at(1, 9) }))).toMatchObject({ tier: 'long_away' });
    expect([0, 1, 6, 7, 400].map(tierFor)).toEqual(['short_break', 'multi_day', 'multi_day', 'long_away', 'long_away']);
  });

  it('once per session, and never again within 4 h (reload / app restart)', () => {
    expect(evaluateWelcome(base({ shownThisSession: true }))).toEqual({ show: false, reason: 'session' });
    const now = at(2, 10);
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 9), nowMs: now, lastShownAt: now - 2 * H }))).toEqual({ show: false, reason: 'recently_shown' });
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 9), nowMs: now, lastShownAt: now - WB_REPEAT_MS }))).toMatchObject({ show: true });
  });

  it('a clock that went backwards or garbage timestamps never show a card (and never throw)', () => {
    expect(evaluateWelcome(base({ lastSeenAt: at(3, 10), nowMs: at(1, 10) }))).toEqual({ show: false, reason: 'bad_clock' });
    expect(evaluateWelcome(base({ lastSeenAt: NaN }))).toEqual({ show: false, reason: 'bad_clock' });
    expect(evaluateWelcome(base({ nowMs: Infinity }))).toEqual({ show: false, reason: 'bad_clock' });
    expect(evaluateWelcome(base({ lastSeenAt: -5 }))).toEqual({ show: false, reason: 'bad_clock' });
    // a "last shown" in the future (clock set back after showing) is ignored, not a permanent block
    expect(evaluateWelcome(base({ lastSeenAt: at(1, 9), nowMs: at(2, 10), lastShownAt: at(5, 10) }))).toMatchObject({ show: true });
  });

  it('awayParts: hours below 2 days, then days', () => {
    expect(awayParts(5 * H + 59 * 60e3)).toEqual({ unit: 'hours', n: 5 });
    expect(awayParts(47 * H)).toEqual({ unit: 'hours', n: 47 });
    expect(awayParts(72 * H)).toEqual({ unit: 'days', n: 3 });
  });
});

// ====================================================================== what
const DV = (o: Partial<DailyView> = {}): DailyView => ({ cleared: false, streak: 0, alive: false, broken: false, lostStreak: 0, ...o });

describe('daily connection: action + streak mood', () => {
  it('today\'s challenge not done → "Vào Thử Thách Hôm Nay" (whatever the levels)', () => {
    expect(welcomeAction(DV(), { index: 3, fails: 9 })).toEqual({ kind: 'daily' });
    expect(welcomeAction(DV({ streak: 4, alive: true }), { index: null, fails: 0 })).toEqual({ kind: 'daily' });
  });
  it('done → "Gỡ Gạc Màn Đang Dở" when the next level already beat the player, else "Vào Chọn Màn"', () => {
    expect(welcomeAction(DV({ cleared: true }), { index: 4, fails: 2 })).toEqual({ kind: 'resume', index: 4 });
    expect(welcomeAction(DV({ cleared: true }), { index: 4, fails: 0 })).toEqual({ kind: 'select' });
    expect(welcomeAction(DV({ cleared: true }), { index: null, fails: 0 })).toEqual({ kind: 'select' });
  });
  it('streak mood: done / pending (alive, today missing) / broken (just lost) / none', () => {
    expect(streakMood(DV({ cleared: true, streak: 3 }))).toBe('done');
    expect(streakMood(DV({ streak: 3, alive: true }))).toBe('pending');
    expect(streakMood(DV({ broken: true, lostStreak: 5 }))).toBe('broken');
    expect(streakMood(DV())).toBe('none');
  });
});

describe('the teasing line', () => {
  const bank: LineBank = UI_VI.wbLines;
  const first = () => 0; // rnd → the first line of a group, and "no title jab" only when ≥ 0.35
  const noJab = () => 0.9;
  it('picks the group of the absence tier (sample lines from the brief)', () => {
    const ctx = { mood: 'none' as const, streak: 0, lostStreak: 0, title: null };
    expect(pickWelcomeLine('short_break', ctx, bank, first)).toEqual({ group: 'short_break', text: 'Đi xả hơi đủ chưa hay sợ quá phải chạy trốn tạm?' });
    expect(pickWelcomeLine('multi_day', ctx, bank, first)).toEqual({ group: 'multi_day', text: 'Tưởng bỏ cuộc luôn rồi chứ?' });
    expect(pickWelcomeLine('long_away', ctx, bank, first)).toEqual({ group: 'long_away', text: 'Lâu lắm mới thấy bóng dáng nhà vô địch... suýt thắng!' });
  });
  it('streak news first: a just-broken streak (days away) or a streak waiting to be saved', () => {
    const broken = pickWelcomeLine('multi_day', { mood: 'broken', streak: 0, lostStreak: 5, title: 'X' }, bank, first);
    expect(broken).toEqual({ group: 'streakBroken', text: 'Hôm qua vắng mặt làm chuỗi "báo" 5 ngày đứt mạch rồi!' });
    const pending = pickWelcomeLine('multi_day', { mood: 'pending', streak: 3, lostStreak: 0, title: null }, bank, () => 0.99);
    expect(pending.group).toBe('streakPending');
    expect(pending.text).toBe('Hôm qua suýt đứt mạch chuỗi "báo" đấy, hôm nay giữ nốt nhé!');
    // a few hours away the same day cannot have broken anything: no "yesterday" line
    expect(pickWelcomeLine('short_break', { mood: 'broken', streak: 0, lostStreak: 5, title: null }, bank, noJab).group).toBe('short_break');
  });
  it('sometimes a jab with the active Báo Thủ title', () => {
    const t = pickWelcomeLine('short_break', { mood: 'done', streak: 2, lostStreak: 0, title: 'Báo Thủ Hệ Tâm Linh' }, bank, first);
    expect(t).toEqual({ group: 'titled', text: 'Báo Thủ Hệ Tâm Linh đã trở lại! Cả xóm chuẩn bị tinh thần.' });
    expect(pickWelcomeLine('short_break', { mood: 'done', streak: 2, lostStreak: 0, title: 'Y' }, bank, noJab).group).toBe('short_break');
  });
  it('VI and EN banks have the same groups, none empty, no leftover placeholders after picking', () => {
    for (const k of Object.keys(UI_VI.wbLines) as (keyof LineBank)[]) {
      expect(UI_EN.wbLines[k].length).toBeGreaterThan(0);
      expect(UI_VI.wbLines[k].length).toBeGreaterThan(0);
    }
    for (let r = 0; r < 1; r += 0.05) {
      for (const tier of ['short_break', 'multi_day', 'long_away'] as const) {
        for (const mood of ['none', 'pending', 'broken', 'done'] as const) {
          const line = pickWelcomeLine(tier, { mood, streak: 3, lostStreak: 4, title: 'T' }, UI_EN.wbLines, () => r).text;
          expect(line).not.toMatch(/\{[nt]\}/);
        }
      }
    }
  });
});

// ====================================================================== storage + no repeats
describe('last seen / last shown: no repeats when moving between screens or reloading', () => {
  afterEach(() => vi.useRealTimers());

  it('WelcomeStore remembers the last card across a reload; damaged data → never shown', () => {
    const a = new WelcomeStore();
    expect(a.lastShownAt).toBe(0);
    a.markShown(at(2, 10));
    expect(new WelcomeStore().lastShownAt).toBe(at(2, 10));
    a.markShown(NaN); // ignored
    expect(new WelcomeStore().lastShownAt).toBe(at(2, 10));
    for (const bad of ['{', '"x"', '[]', JSON.stringify({ lastShownAt: 'yesterday' }), JSON.stringify({ lastShownAt: -1 })]) {
      localStorage.setItem('binh-tinh-nao/welcome/v1', bad);
      SafeStorage.clearMemory('binh-tinh-nao/');
      expect(new WelcomeStore().lastShownAt).toBe(0);
    }
  });

  it('a whole session: shown once → menu ↔ level select ↔ levels never bring it back; a reload 1 h later neither', () => {
    vi.useFakeTimers();
    vi.setSystemTime(at(1, 9));
    const m = new PlayMetrics(); // first launch: lastSeen = now
    vi.setSystemTime(at(3, 18)); // 2 days later, a new session
    const lastSeen = m.data.lastSeen;
    const store = new WelcomeStore();
    let shown = false;
    const check = () => {
      const now = Date.now();
      const d = evaluateWelcome({ nowMs: now, lastSeenAt: lastSeen, onboarded: true, shownThisSession: shown, lastShownAt: store.lastShownAt });
      if (d.show) {
        shown = true;
        store.markShown(now);
      }
      return d.show;
    };
    expect(check()).toBe(true);
    m.touch(); // the player answered the card: last seen = now
    expect(m.data.lastSeen).toBe(at(3, 18));
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(60e3); // back to the menu again and again
      expect(check()).toBe(false);
    }
    // reload an hour later: new session flag, but the stored "last shown" + the fresh last-seen block it
    shown = false;
    vi.setSystemTime(at(3, 19));
    expect(evaluateWelcome({ nowMs: Date.now(), lastSeenAt: m.data.lastSeen, onboarded: true, shownThisSession: false, lastShownAt: new WelcomeStore().lastShownAt }).show).toBe(false);
  });
});

// ====================================================================== the card
describe('WelcomeCard UI', () => {
  let layer: HTMLElement;
  let clock = 1000;
  const press = (b: Element) => {
    const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    b.dispatchEvent(new PointerEvent('pointerup', o));
  };
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
    clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    // happy-dom has no 2D canvas (the kid's face): a no-op context
    const noop = (): unknown => new Proxy({}, { get: () => noop, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => noop()) as never);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
  const INFO = {
    tier: 'multi_day' as const,
    line: 'Tưởng bỏ cuộc luôn rồi chứ?',
    away: 'Vắng mặt 3 ngày',
    goal: { title: '📅 Thử thách hôm nay: Nút Nhút Nhát 🪞 Gương soi', sub: 'Mọi thứ bị lật ngược.' },
    context: '🔥 Chuỗi 3 ngày: xong hôm nay để lên 4',
    primary: UI_VI.wbBtnDaily,
    selectLink: true,
  };

  it('daily suggestion: line, absence, goal, streak summary, the big button (armed after 250 ms)', () => {
    const h = { primary: vi.fn(), select: vi.fn(), skip: vi.fn() };
    const c = new WelcomeCard(layer);
    c.show(INFO, h);
    expect(layer.querySelector('.welcome-card')?.classList.contains('wb-multi_day')).toBe(true);
    expect(layer.querySelector('.wb-line')?.textContent).toBe('“Tưởng bỏ cuộc luôn rồi chứ?”');
    expect(layer.querySelector('.wb-ctx')?.textContent).toBe('🔥 Chuỗi 3 ngày: xong hôm nay để lên 4');
    const play = layer.querySelector('.btn-retry')!;
    expect(play.textContent).toBe('▶ Vào Thử Thách Hôm Nay');
    press(play); // the tap that resumed the app: ignored
    expect(h.primary).not.toHaveBeenCalled();
    clock += 300;
    press(play);
    expect(h.primary).toHaveBeenCalledTimes(1);
    expect(c.open).toBe(false);
  });

  it('"☰ Chọn màn" and "Bỏ qua · Vào Menu" close the card and report; no select link when the button already is "Vào Chọn Màn"', () => {
    const h = { primary: vi.fn(), select: vi.fn(), skip: vi.fn() };
    const c = new WelcomeCard(layer);
    c.show(INFO, h);
    const [select, skip] = layer.querySelectorAll('.wb-links button');
    expect([select.textContent, skip.textContent]).toEqual(['☰ Chọn màn', 'Bỏ qua · Vào Menu']);
    clock += 200;
    press(select);
    expect(h.select).toHaveBeenCalledTimes(1);
    expect(c.open).toBe(false);
    c.show(INFO, h);
    clock += 200;
    press(layer.querySelector('.wb-links .btn-link')!);
    expect(h.skip).not.toHaveBeenCalled(); // that was "☰ Chọn màn" again
    c.show({ ...INFO, primary: UI_VI.wbBtnSelect, selectLink: false }, h);
    expect(layer.querySelectorAll('.wb-links button')).toHaveLength(1);
    clock += 200;
    press(layer.querySelector('.wb-links .btn-link')!);
    expect(h.skip).toHaveBeenCalledTimes(1);
    expect(layer.querySelector('.welcome-card')).toBeNull();
  });
});
