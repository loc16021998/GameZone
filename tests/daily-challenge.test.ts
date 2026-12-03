/**
 * Daily Troll Challenge ("Thử Thách Hôm Nay"):
 *   - the generator: same date key → same challenge (every device, all day), a new day → a new one,
 *     explicit seeds, calendar arithmetic that no time zone / DST can shift
 *   - the streak: first day, consecutive days, replays the same day, missed days, a clock set back
 *   - "Độ nhọ hôm nay": per-day attempts / losses / near misses / traps / worst excuse, days kept apart
 *   - the store: localStorage round trip, v1 migration, damaged saves, the daily card UI
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { setLang } from '../src/i18n';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { BADGE_AT, DailyStore, planFor } from '../src/systems/Daily';
import {
  addDays,
  dateKeyOf,
  daysBetween,
  generateDailyChallenge,
  isDateKey,
  msToTomorrow,
  MUTATORS,
  todayKey,
} from '../src/systems/DailyChallenge';
import { completeStreak, freshStreak, sanitizeStreak, streakView, type StreakState } from '../src/systems/DailyStreak';
import {
  addDailyPlay,
  addExcuse,
  addPlay,
  buildDaySharePayload,
  emptyDay,
  KEEP_DAYS,
  nearRate,
  pruneDays,
  sanitizeDay,
  topTag,
  unluckRank,
} from '../src/systems/DailyUnluck';
import { DailyCard } from '../src/ui/DailyCard';

const KEY = 'binh-tinh-nao/daily/v1';
const N = 40;

beforeEach(() => {
  setLang('vi');
  localStorage.clear();
  SafeStorage.clearMemory('binh-tinh-nao/');
});

// ====================================================================== generator
describe('DailyChallengeGenerator', () => {
  it('the same date key gives the same challenge (two devices, morning and night)', () => {
    const a = generateDailyChallenge('2026-12-01', N);
    const b = generateDailyChallenge('2026-12-01', N);
    expect(a).toEqual(b);
    expect(a.date).toBe('2026-12-01');
    expect(a.code).toBe('D-20261201');
    expect(a.levelIndex).toBeGreaterThanOrEqual(0);
    expect(a.levelIndex).toBeLessThan(N);
    expect(MUTATORS).toContain(a.mutator);
    // the local time of day does not matter: 00:00 and 23:59 are the same key
    expect(dateKeyOf(new Date(2026, 11, 1, 0, 0, 1))).toBe('2026-12-01');
    expect(dateKeyOf(new Date(2026, 11, 1, 23, 59, 59))).toBe('2026-12-01');
    expect(dateKeyOf(new Date(2026, 11, 2, 0, 0, 0))).toBe('2026-12-02');
  });

  it('changes with the day: never the same level two days in a row, spread over the levels and rules', () => {
    const days = Array.from({ length: 120 }, (_, i) => generateDailyChallenge(addDays('2026-11-01', i), N));
    for (let i = 1; i < days.length; i++) expect(days[i].levelIndex).not.toBe(days[i - 1].levelIndex);
    expect(new Set(days.map((d) => d.levelIndex)).size).toBeGreaterThan(25);
    expect(new Set(days.map((d) => d.mutator)).size).toBe(MUTATORS.length);
    expect(new Set(days.map((d) => d.code)).size).toBe(120);
  });

  it('explicit seed: the same seed → the same level + rule whatever the date; default seed = the date key', () => {
    const a = generateDailyChallenge('2026-12-01', N, { seed: 'event-tet' });
    const b = generateDailyChallenge('2027-02-17', N, { seed: 'event-tet' });
    expect([a.levelIndex, a.mutator]).toEqual([b.levelIndex, b.mutator]);
    expect(a.seed).toBe('event-tet');
    expect(generateDailyChallenge('2026-12-01', N, { seed: 42 }).seed).toBe('42');
    expect(generateDailyChallenge('2026-12-01', N).seed).toBe('2026-12-01');
  });

  it('the old planFor() gives exactly the same challenge (no surprise for players across the update)', () => {
    for (let i = 0; i < 30; i++) {
      const k = addDays('2026-12-01', i);
      expect(planFor(k, N)).toEqual(generateDailyChallenge(k, N));
    }
  });

  it('the mutator effect is a copy (a level cannot change the rule of the day for everyone)', () => {
    const a = generateDailyChallenge('2026-12-01', N);
    a.fx.speed = 99;
    expect(generateDailyChallenge('2026-12-01', N).fx.speed).not.toBe(99);
  });

  it('bad inputs: invalid keys are rejected, a level count of 0 / NaN still gives level 0', () => {
    expect(() => generateDailyChallenge('2026-02-30', N)).toThrow(RangeError);
    expect(() => generateDailyChallenge('hôm nay', N)).toThrow(RangeError);
    expect(generateDailyChallenge('2026-12-01', 0).levelIndex).toBe(0);
    expect(generateDailyChallenge('2026-12-01', NaN).levelIndex).toBe(0);
    expect(generateDailyChallenge('2026-12-01', 1).levelIndex).toBe(0);
  });
});

describe('date keys (time-zone free)', () => {
  it('isDateKey: real calendar dates only', () => {
    expect(isDateKey('2026-12-01')).toBe(true);
    expect(isDateKey('2028-02-29')).toBe(true); // leap year
    expect(isDateKey('2027-02-29')).toBe(false);
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('2026-1-1')).toBe(false);
    expect(isDateKey(20261201)).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });

  it('addDays / daysBetween across months, years, leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-12-05', '2026-12-01')).toBe(-4);
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('daylight-saving days still count as exactly one day (keys are compared in pure calendar arithmetic)', () => {
    const tz = process.env.TZ;
    try {
      for (const zone of ['America/New_York', 'Europe/London', 'Australia/Sydney', 'Asia/Ho_Chi_Minh']) {
        process.env.TZ = zone;
        expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2); // US spring forward on 03-08
        expect(addDays('2026-03-28', 1)).toBe('2026-03-29'); // EU spring forward on 03-29
        expect(addDays('2026-10-03', 2)).toBe('2026-10-05'); // AU on 10-04
        expect(addDays('2026-11-01', 1)).toBe('2026-11-02'); // US fall back
      }
    } finally {
      process.env.TZ = tz;
    }
  });

  it('todayKey: ?date= overrides today for testing, invalid values are ignored', () => {
    const now = new Date(2026, 11, 1, 9, 30);
    expect(todayKey(now, '')).toBe('2026-12-01');
    expect(todayKey(now, '?date=2027-01-15')).toBe('2027-01-15');
    expect(todayKey(now, '?date=2027-02-30')).toBe('2026-12-01');
    expect(todayKey(now, '?date=<script>')).toBe('2026-12-01');
  });

  it('msToTomorrow: counts down to the next local midnight', () => {
    expect(msToTomorrow(new Date(2026, 11, 1, 23, 59, 30))).toBe(30_000);
    expect(msToTomorrow(new Date(2026, 11, 1, 0, 0, 0))).toBeGreaterThan(22 * 3600_000);
  });
});

// ====================================================================== streak
const run = (s: StreakState, ...dates: string[]) => dates.reduce((st, d) => completeStreak(st, d).state, s);

describe('DailyStreakTracker', () => {
  it('first completion → 1; the next day → 2, 3…; best follows', () => {
    let r = completeStreak(freshStreak(), '2026-12-01');
    expect(r.event).toBe('first');
    expect(r.state.currentStreak).toBe(1);
    r = completeStreak(r.state, '2026-12-02');
    expect(r.event).toBe('continued');
    r = completeStreak(r.state, '2026-12-03');
    expect(r.state).toEqual({ currentStreak: 3, bestStreak: 3, lastCompletedDateKey: '2026-12-03', totalCompleted: 3 });
  });

  it('replaying the same day many times never adds to the streak', () => {
    let s = run(freshStreak(), '2026-12-01', '2026-12-02');
    for (let i = 0; i < 5; i++) {
      const r = completeStreak(s, '2026-12-02');
      expect(r.event).toBe('same_day');
      s = r.state;
    }
    expect(s.currentStreak).toBe(2);
    expect(s.totalCompleted).toBe(2);
  });

  it('a month boundary / new year counts as consecutive', () => {
    expect(run(freshStreak(), '2026-11-30', '2026-12-01').currentStreak).toBe(2);
    expect(run(freshStreak(), '2026-12-31', '2027-01-01').currentStreak).toBe(2);
    expect(run(freshStreak(), '2028-02-28', '2028-02-29', '2028-03-01').currentStreak).toBe(3);
  });

  it('missing 1 or more days: the shown streak drops to 0, the next completion starts over at 1, best is kept', () => {
    const s = run(freshStreak(), '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04');
    expect(streakView(s, '2026-12-05')).toMatchObject({ currentStreak: 4, alive: true, broken: false, completedToday: false });
    expect(streakView(s, '2026-12-06')).toMatchObject({ currentStreak: 0, alive: false, broken: true, missedDays: 1 });
    expect(streakView(s, '2026-12-10').missedDays).toBe(5);
    const r = completeStreak(s, '2026-12-06');
    expect(r.event).toBe('restarted');
    expect(r.state).toMatchObject({ currentStreak: 1, bestStreak: 4, totalCompleted: 5 });
  });

  it('viewing never changes the saved state (a clock that jumps cannot wipe the streak)', () => {
    const s = run(freshStreak(), '2026-12-01', '2026-12-02');
    const before = JSON.stringify(s);
    streakView(s, '2027-06-01');
    streakView(s, '2020-01-01');
    expect(JSON.stringify(s)).toBe(before);
  });

  it('clock set back (or flying west): the streak stays alive, completing an earlier day changes nothing', () => {
    const s = run(freshStreak(), '2026-12-01', '2026-12-02', '2026-12-03');
    expect(streakView(s, '2026-12-01')).toMatchObject({ currentStreak: 3, broken: false });
    const back = completeStreak(s, '2026-12-01');
    expect(back.event).toBe('past_day');
    expect(back.state).toEqual(s);
    // the real next day still continues normally
    expect(completeStreak(back.state, '2026-12-04').state.currentStreak).toBe(4);
  });

  it('clock set forward then back: at most +1 per real completion', () => {
    let s = run(freshStreak(), '2026-12-01'); // real day 1
    s = completeStreak(s, '2026-12-02').state; // clock moved to tomorrow: +1 (looks like a real next day)
    s = completeStreak(s, '2026-12-01').state; // clock back to today: ignored
    s = completeStreak(s, '2026-12-02').state; // the real day 2: same day, ignored
    expect(s.currentStreak).toBe(2);
    expect(s.totalCompleted).toBe(2);
  });

  it('a damaged save gives a safe state', () => {
    expect(sanitizeStreak(null)).toEqual(freshStreak());
    expect(sanitizeStreak('x')).toEqual(freshStreak());
    expect(sanitizeStreak({ currentStreak: NaN, bestStreak: -3, lastCompletedDateKey: 'hôm qua' })).toEqual(freshStreak());
    // a streak without a date is meaningless → 0; best can never be below current
    expect(sanitizeStreak({ currentStreak: 5, lastCompletedDateKey: '' }).currentStreak).toBe(0);
    expect(sanitizeStreak({ currentStreak: 5.9, bestStreak: 2, lastCompletedDateKey: '2026-12-01' })).toMatchObject({ currentStreak: 5, bestStreak: 5 });
  });
});

// ====================================================================== day summary
describe('Daily Unluck Summary', () => {
  it('counts attempts, losses, near misses, traps, the favourite trap and the worst excuse of the day', () => {
    const d = emptyDay('2026-12-01');
    addPlay(d, { won: false, near: true, tag: 'decoy' , trap: true });
    addPlay(d, { won: false, tag: 'decoy', trap: true });
    addPlay(d, { won: false, near: true, tag: 'timeout' });
    addPlay(d, { won: true });
    expect(d).toMatchObject({ attempts: 4, wins: 1, fails: 3, near: 2, traps: 2 });
    expect(topTag(d)).toEqual({ tag: 'decoy', n: 2 });
    expect(nearRate(d)).toBeCloseTo(2 / 3);
    expect(addExcuse(d, 'ex-a', 0.4)).toBe(true);
    expect(addExcuse(d, 'ex-b', 0.2)).toBe(false); // hurts less: kept the first one
    expect(addExcuse(d, 'ex-c', 1.1)).toBe(true);
    expect(d.worst).toEqual({ ex: 'ex-c', score: 1.1 });
  });

  it('the daily challenge block: first clear only once, tries until the first clear, best time', () => {
    const d = emptyDay('2026-12-01');
    addDailyPlay(d, { won: false, near: true });
    addDailyPlay(d, { won: false });
    expect(addDailyPlay(d, { won: true, time: 5.2 }).firstClear).toBe(true);
    expect(addDailyPlay(d, { won: true, time: 3.1 }).firstClear).toBe(false); // replay to improve
    addDailyPlay(d, { won: false });
    expect(d.daily).toEqual({ attempts: 5, fails: 3, near: 1, cleared: true, attemptsToClear: 3, bestTime: 3.1 });
  });

  it('the "độ nhọ" rank follows the losses of the day', () => {
    const r = (attempts: number, fails: number) => unluckRank({ attempts, fails });
    expect([r(0, 0), r(2, 0), r(1, 1), r(3, 2), r(3, 3), r(6, 6), r(10, 10), r(30, 25)]).toEqual([0, 1, 2, 2, 3, 4, 5, 6]);
    expect(UI_VI.unluckRanks).toHaveLength(7);
    expect(UI_EN.unluckRanks).toHaveLength(7);
  });

  it('a damaged day is cleaned: NaN → 0, impossible counts clamped', () => {
    const d = sanitizeDay({ attempts: 2, fails: 5, near: 99, traps: -1, wins: 'x', tags: { a: 2, b: NaN }, worst: { ex: 7 }, daily: { fails: 2, cleared: true, attemptsToClear: 50, bestTime: -2 } }, '2026-12-01');
    expect(d).toMatchObject({ attempts: 5, fails: 5, near: 5, traps: 0, wins: 0, tags: { a: 2 }, worst: null });
    expect(d.daily).toEqual({ attempts: 3, fails: 2, near: 0, cleared: true, attemptsToClear: 3, bestTime: 0 });
    expect(sanitizeDay('garbage', '2026-12-01')).toEqual(emptyDay('2026-12-01'));
  });

  it('keeps the newest 14 days, drops invalid keys', () => {
    const days: Record<string, ReturnType<typeof emptyDay>> = { 'not-a-day': emptyDay('x') };
    for (let i = 0; i < 20; i++) days[addDays('2026-11-20', i)] = emptyDay(addDays('2026-11-20', i));
    const kept = Object.keys(pruneDays(days));
    expect(kept).toHaveLength(KEEP_DAYS);
    expect(kept[0]).toBe(addDays('2026-11-20', 6));
    expect(kept.at(-1)).toBe(addDays('2026-11-20', 19));
  });

  it('share text: date, rank, numbers, daily result, streak, the worst excuse (VI + EN)', () => {
    const d = emptyDay('2026-12-01');
    for (let i = 0; i < 6; i++) addPlay(d, { won: false, near: i < 2, trap: i < 3 });
    addPlay(d, { won: true });
    addDailyPlay(d, { won: true, time: 3 });
    const vi = buildDaySharePayload({ day: d, dateLabel: '01/12', streak: 3, excuse: 'Tại cái nút nó trơn' }, UI_VI).text;
    expect(vi).toContain('📅 Độ nhọ ngày 01/12: 🙃 Nhọ có hệ thống');
    expect(vi).toContain('🎮 7 lượt · 💀 6 lần thua · 😱 2 pha sát nút · 🪤 3 lần dính bẫy');
    expect(vi).toContain('xong sau 1 lần');
    expect(vi).toContain('🔥 Chuỗi 3 ngày');
    expect(vi).toContain('“Tại cái nút nó trơn”');
    const en = buildDaySharePayload({ day: emptyDay('2026-12-01'), dateLabel: '12/01', streak: 0, excuse: null }, UI_EN).text;
    expect(en).toContain('Not on the field yet');
    expect(en).not.toContain('🔥');
    expect(en).not.toContain('😤');
  });
});

// ====================================================================== the store (localStorage)
describe('DailyStore', () => {
  it('days are kept apart: yesterday\'s losses never leak into today', () => {
    const s = new DailyStore();
    s.recordPlay('2026-12-01', { won: false, near: true });
    s.recordPlay('2026-12-01', { won: false });
    s.recordExcuse('2026-12-01', 'ex-1', 0.9);
    s.recordFail('2026-12-01', true);
    s.recordPlay('2026-12-02', { won: false, trap: true });
    expect(s.status('2026-12-02').day).toMatchObject({ attempts: 1, fails: 1, near: 0, traps: 1, worst: null });
    expect(s.status('2026-12-02').bao).toBe(0);
    expect(s.day('2026-12-01')).toMatchObject({ attempts: 2, fails: 2, near: 1, worst: { ex: 'ex-1' } });
    expect(s.day('2026-12-01').daily).toMatchObject({ fails: 1, near: 1 });
    expect(s.day('2026-12-03').attempts).toBe(0); // a new day starts empty
  });

  it('streak through the store: completedToday, replays, missed days, badges only when first reached', () => {
    const s = new DailyStore();
    expect(s.recordFail('2026-12-01')).toBe(1);
    const w1 = s.recordWin('2026-12-01', 4.2);
    expect(w1).toMatchObject({ streak: 1, firstToday: true, newBadge: 0, event: 'first' });
    expect(s.status('2026-12-01')).toMatchObject({ cleared: true, completedToday: true, bao: 1, bestTime: 4.2 });
    expect(s.recordWin('2026-12-01', 3.0)).toMatchObject({ streak: 1, firstToday: false, newBadge: null, event: null });
    expect(s.status('2026-12-01').bestTime).toBe(3.0);
    s.recordWin('2026-12-02', 5);
    expect(s.recordWin('2026-12-03', 5)).toMatchObject({ streak: 3, newBadge: BADGE_AT.indexOf(3) });
    expect(s.status('2026-12-04')).toMatchObject({ streak: 3, cleared: false, completedToday: false, alive: true });
    // missed 12-04 → broken on 12-05; clearing restarts at 1 without a "new" 🥉 badge
    expect(s.status('2026-12-05')).toMatchObject({ streak: 0, broken: true, missedDays: 1, bestStreak: 3 });
    expect(s.recordWin('2026-12-05', 5)).toMatchObject({ streak: 1, event: 'restarted', newBadge: null });
    expect(s.badge()).toBe(1);
  });

  it('survives a reload (localStorage round trip)', () => {
    const a = new DailyStore();
    a.recordPlay('2026-12-01', { won: false, near: true, tag: 'decoy', trap: true });
    a.recordExcuse('2026-12-01', 'ex-9', 1.2);
    a.recordFail('2026-12-01', true);
    a.recordWin('2026-12-01', 2.5);
    const b = new DailyStore();
    expect(b.status('2026-12-01')).toEqual(a.status('2026-12-01'));
    expect(JSON.parse(localStorage.getItem(KEY)!).version).toBe(2);
  });

  it('migrates an old (v1) save: streak, best, today\'s "báo" count and the clear', () => {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, lastCleared: '2026-11-30', streak: 4, bestStreak: 6, day: '2026-11-30', bao: 3, cleared: true, bestTime: 2.5, totalCleared: 9 }));
    const s = new DailyStore();
    expect(s.status('2026-12-01')).toMatchObject({ streak: 4, bestStreak: 6, alive: true, totalCleared: 9, cleared: false });
    expect(s.day('2026-11-30').daily).toEqual({ attempts: 4, fails: 3, near: 0, cleared: true, attemptsToClear: 4, bestTime: 2.5 });
    expect(s.recordWin('2026-12-01', 3).streak).toBe(5);
  });

  it('damaged / foreign saves fall back to defaults without throwing', () => {
    for (const bad of ['{', '"x"', '[]', 'null', JSON.stringify({ version: 2, streak: 'x', days: { '2026-12-01': 'x', nope: {} } }), JSON.stringify({ version: 2, days: [] })]) {
      localStorage.setItem(KEY, bad);
      SafeStorage.clearMemory('binh-tinh-nao/');
      const s = new DailyStore();
      const st = s.status('2026-12-01');
      expect(st.streak).toBe(0);
      expect(st.day.attempts).toBe(0);
      expect(Number.isFinite(st.bestStreak)).toBe(true);
      s.recordPlay('2026-12-01', { won: true });
      expect(s.day('2026-12-01').attempts).toBe(1);
    }
  });

  it('only the last 14 days are saved; invalid date keys are ignored', () => {
    const s = new DailyStore();
    for (let i = 0; i < 20; i++) s.recordPlay(addDays('2026-11-01', i), { won: false });
    s.recordPlay('2026-02-30', { won: false });
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    expect(Object.keys(saved.days)).toHaveLength(KEEP_DAYS);
    expect(saved.days['2026-11-01']).toBeUndefined();
    expect(s.day(addDays('2026-11-01', 19)).fails).toBe(1);
  });
});

// ====================================================================== the card
describe('daily card UI', () => {
  let layer: HTMLElement;
  let clock = 1000;
  const press = (b: Element) => {
    const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    b.dispatchEvent(new PointerEvent('pointerup', o));
  };
  const DEF = { strings: { vi: { title: 'Nút Nhút Nhát' }, en: { title: 'Shy Button' } } } as never;
  beforeEach(() => {
    layer = document.body.appendChild(document.createElement('div'));
    clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('shows the label, the streak, today\'s unluck numbers, the rank and the worst excuse; share + play work', () => {
    const s = new DailyStore();
    for (let i = 0; i < 4; i++) s.recordPlay('2026-12-02', { won: false, near: i === 0, trap: i < 2 });
    s.recordWin('2026-12-01', 3);
    const plan = generateDailyChallenge('2026-12-02', N);
    const onPlay = vi.fn();
    const onShare = vi.fn();
    const card = new DailyCard(layer);
    card.show(plan, DEF, { status: s.status('2026-12-02'), badge: s.badge(), worstExcuse: 'Tại trời mưa', onPlay, onShare });
    expect(layer.querySelector('.kicker')?.textContent).toBe('📅 Thử Thách Hôm Nay · 02/12/2026');
    expect(layer.querySelector('.dc-nomercy')?.textContent).toContain('D-20261202');
    expect(layer.querySelector('.dc-stat b')?.textContent).toBe('🔥 1');
    expect(layer.querySelector('.dc-goal')?.textContent).toBe('Xong hôm nay → 🔥 2 ngày');
    expect([...layer.querySelectorAll('.du-cell b')].map((b) => b.textContent)).toEqual(['4', '4', '1', '2']);
    expect(layer.querySelector('.du-rank')?.textContent).toBe('😬 Nhọ vừa phải');
    expect(layer.querySelector('.du-quote')?.textContent).toBe('😤 “Tại trời mưa”');
    clock += 200;
    press(layer.querySelector('.du-share')!);
    expect(onShare).toHaveBeenCalledTimes(1);
    press(layer.querySelector('.btn-retry')!);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(card.open).toBe(false);
  });

  it('nothing played yet: empty note, no share button; a broken streak is explained; cleared → "play again"', () => {
    const s = new DailyStore();
    s.recordWin('2026-12-01', 3);
    const card = new DailyCard(layer);
    card.show(generateDailyChallenge('2026-12-04', N), DEF, { status: s.status('2026-12-04'), badge: 0, worstExcuse: null, onPlay: vi.fn(), onShare: vi.fn() });
    expect(layer.querySelector('.du-empty')).not.toBeNull();
    expect(layer.querySelector('.du-share')).toBeNull();
    expect(layer.querySelector('.du-rank')?.textContent).toBe('😶 Chưa ra quân');
    expect(layer.querySelector('.dc-broken')?.textContent).toContain('lỡ 2 ngày');
    card.close();
    s.recordWin('2026-12-04', 2);
    card.show(generateDailyChallenge('2026-12-04', N), DEF, { status: s.status('2026-12-04'), badge: 0, worstExcuse: null, onPlay: vi.fn(), onShare: null });
    expect(layer.querySelector('.btn-retry')?.textContent).toBe('▶ Chơi lại cho vui');
    expect(layer.querySelector('.dc-stat.ok small')?.textContent).toBe('xong sau 1 lần · 2.0s');
    card.close();
    expect(layer.children).toHaveLength(0);
  });
});

// ====================================================================== level select entry
describe('level select: 📅 entry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
  it('shows the streak and the done state in the summary bar, and opens the daily card', async () => {
    const { LevelSelect } = await import('../src/ui/LevelSelect');
    const { titleSummary } = await import('../src/systems/LevelBoard');
    let clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const layer = document.body.appendChild(document.createElement('div'));
    const h = { play: vi.fn(), back: vi.fn(), report: vi.fn(), titles: vi.fn(), dex: vi.fn(), stats: vi.fn(), daily: vi.fn(), toggleUnlockAll: vi.fn() };
    const s = new LevelSelect(layer, h as never);
    const head = (daily: { streak: number; done: boolean; broken: boolean }) => ({ totalFails: 3, unluckiest: null, titles: titleSummary([], null), testMode: false, unlockedAll: false, daily });
    s.show([], head({ streak: 3, done: false, broken: false }));
    const pill = layer.querySelector('.select-summary .ls-daily')!;
    expect(pill.textContent).toBe('📅 Hôm nay🔥3●');
    expect(pill.classList.contains('done')).toBe(false);
    expect(pill.getAttribute('aria-label')).toContain('🔥 Chuỗi 3 ngày');
    clock += 200;
    const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
    pill.dispatchEvent(new PointerEvent('pointerdown', o));
    pill.dispatchEvent(new PointerEvent('pointerup', o));
    expect(h.daily).toHaveBeenCalledTimes(1);
    s.show([], head({ streak: 0, done: true, broken: false }));
    const done = layer.querySelector('.ls-daily')!;
    expect(done.textContent).toBe('📅 Hôm nay✅');
    expect(done.classList.contains('done')).toBe(true);
    s.hide();
  });
});
