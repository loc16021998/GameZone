/**
 * Daily Troll Challenge lines: welcome (by the streak day: 1 / 2–3 / 4–7 / 8+), tease (a lost daily attempt), victory.
 *   - the right tier, {streak} / {fails} filled as whole numbers, never a "{…}" left, never "0 ngày" / "0 lần"
 *   - no immediate repeat in a group, deterministic picks with rng / index
 *   - wired: the daily card shows the welcome, the daily fail card the tease, the daily win card the victory
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { DAILY_LINES, WELCOME_TIERS } from '../src/data/dailyLines';
import { setLang } from '../src/i18n';
import { DailyStore } from '../src/systems/Daily';
import { generateDailyChallenge } from '../src/systems/DailyChallenge';
import { DailyChallengeLines, streakDay, welcomeTier } from '../src/systems/DailyChallengeLines';
import { LineRotator } from '../src/systems/ChallengeLines';
import { DailyCard } from '../src/ui/DailyCard';

const mem = () => new LineRotator(false);
const lines = (lang: 'vi' | 'en' = 'vi') => new DailyChallengeLines({ lang: () => lang, memory: mem() });
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};
const LEFTOVER = /\{\w*\}|undefined|null|NaN/;

describe('the line bank', () => {
  it('3 groups; welcome has the 4 streak tiers; VI and EN have the same shape; only {streak} / {fails}', () => {
    expect(WELCOME_TIERS).toEqual(['d1', 'd2_3', 'd4_7', 'd8']);
    for (const l of ['vi', 'en'] as const) {
      const b = DAILY_LINES[l];
      for (const t of WELCOME_TIERS) expect(b.welcome[t].length, `${l} ${t}`).toBe(2);
      expect(b.tease).toHaveLength(5);
      expect(b.victory).toHaveLength(4);
      const all = [...WELCOME_TIERS.flatMap((t) => b.welcome[t]), ...b.tease, ...b.victory];
      for (const s of all) for (const m of s.matchAll(/\{(\w+)\}/g)) expect(['streak', 'fails'], s).toContain(m[1]);
    }
    // day 1 is the start of a streak: no "{streak}" there
    for (const s of DAILY_LINES.vi.welcome.d1) expect(s).not.toContain('{streak}');
  });
});

describe('streak tiers', () => {
  it('day 1 / 2–3 / 4–7 / 8+; garbage → day 1', () => {
    expect([1, 2, 3, 4, 7, 8, 30].map(welcomeTier)).toEqual(['d1', 'd2_3', 'd2_3', 'd4_7', 'd4_7', 'd8', 'd8']);
    expect([0, -3, NaN, Infinity].map(welcomeTier)).toEqual(['d1', 'd1', 'd1', 'd1']);
  });
  it('the day the player is on: today counts once cleared; before that it is streak + 1; a broken streak → day 1', () => {
    expect(streakDay({ streak: 3, cleared: false })).toBe(4); // 3 days done, today would be the 4th
    expect(streakDay({ streak: 4, cleared: true })).toBe(4); // today was the 4th
    expect(streakDay({ streak: 0, cleared: false })).toBe(1); // no live streak
    expect(streakDay({ streak: NaN, cleared: false })).toBe(1);
  });
  it('the welcome line comes from the tier and says the day', () => {
    const L = lines();
    expect(DAILY_LINES.vi.welcome.d1).toContain(L.welcome(1, { index: 0 }));
    expect(L.welcome(2, { index: 0 })).toBe("Chuỗi 2 ngày liên tiếp! Hóa ra hôm qua chưa đủ 'cay' để bạn chừa.");
    expect(L.welcome(3, { index: 1 })).toBe('Quay lại đúng nhịp ngày thứ 3—màn hôm nay đang chờ xem ngón tay bạn có run không.');
    expect(L.welcome(5, { index: 0 })).toBe('Chuỗi 5 ngày! Bị trêu mỗi ngày mà vẫn quay lại đều đặn thì đúng là đam mê thật sự.');
    expect(L.welcome(12, { index: 1 })).toBe('Ngày thứ 12! Giữ chuỗi lâu thế này rồi mà vẫn bị lừa thì... cũng hơi nể.');
  });
});

describe('safe interpolation', () => {
  it('every line of every group, VI + EN, with values: numbers in, nothing left over', () => {
    for (const l of ['vi', 'en'] as const) {
      const L = lines(l);
      for (const day of [1, 2, 3, 4, 7, 8, 30]) for (let i = 0; i < 2; i++) expect(L.welcome(day, { index: i }), `${l} ${day}`).not.toMatch(LEFTOVER);
      for (let i = 0; i < 5; i++) expect(L.tease({ fails: 4, streak: 6 }, { index: i })).not.toMatch(LEFTOVER);
      for (let i = 0; i < 4; i++) expect(L.victory({ fails: 2, streak: 6 }, { index: i })).not.toMatch(LEFTOVER);
    }
  });
  it('numbers are whole and never negative (2.9 → 2); a forced line with a missing value drops the gap, not "{…}"', () => {
    const L = lines();
    expect(L.tease({ fails: 2.9, streak: 3 }, { index: 0 })).toBe("Thử thách hôm nay mới mở đã vội 'báo' 2 lần—định làm kỷ lục mở màn à?");
    expect(L.tease({ fails: -4, streak: 3 }, { index: 0 })).not.toMatch(LEFTOVER);
  });
  it('no "Chuỗi 0 ngày" / "sau 0 lần": a line is only picked when its number is ≥ 1', () => {
    const L = lines();
    for (let k = 0; k < 40; k++) {
      const r = () => (k * 0.137) % 1;
      expect(L.tease({ fails: 1, streak: 0 }, { rng: r })).not.toMatch(/Chuỗi|\{/);
      expect(L.victory({ fails: 0, streak: 1 }, { rng: r })).not.toMatch(/sau \d+ lần|\{/);
    }
  });
});

describe('no immediate repeat, deterministic with rng / index', () => {
  it('the same rng twice in a row still gives a different line (the last one is avoided)', () => {
    const L = lines();
    const a = L.tease({ fails: 3, streak: 2 }, { rng: () => 0 });
    const b = L.tease({ fails: 3, streak: 2 }, { rng: () => 0 });
    expect(b).not.toBe(a);
    const v1 = L.victory({ fails: 2, streak: 4 }, { rng: () => 0.99 });
    const v2 = L.victory({ fails: 2, streak: 4 }, { rng: () => 0.99 });
    expect(v2).not.toBe(v1);
    // welcome tiers are remembered separately
    const w1 = L.welcome(5, { rng: seq(0) });
    expect(L.welcome(5, { rng: seq(0) })).not.toBe(w1);
  });
  it('index forces a line (tests / previews)', () => {
    expect(lines().victory({ fails: 3, streak: 4 }, { index: 2 })).toBe("Chốt hạ thử thách ngày thành công sau 3 lần 'báo'! Đúng kiểu càng thua càng tỉnh.");
  });
});

describe('wired into the Daily Troll Challenge', () => {
  let layer: HTMLElement;
  beforeEach(() => {
    localStorage.clear();
    SafeStorage.clearMemory('binh-tinh-nao/');
    setLang('vi');
    layer = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
  it('the daily card shows the welcome line under the level title (a 3-day streak, today not done → day 4)', () => {
    const s = new DailyStore();
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) s.recordWin(d, 2);
    const st = s.status('2026-12-04');
    const day = streakDay(st);
    expect(day).toBe(4);
    const line = lines().welcome(day, { index: 0 });
    const DEF = { strings: { vi: { title: 'Nút Nhút Nhát' }, en: { title: 'Shy Button' } } } as never;
    new DailyCard(layer).show(generateDailyChallenge('2026-12-04', 40), DEF, { status: st, badge: -1, worstExcuse: null, line, onPlay: vi.fn(), onShare: null });
    const h2 = layer.querySelector('h2')!;
    expect(h2.nextElementSibling?.className).toBe('dc-hello');
    expect(h2.nextElementSibling?.textContent).toBe('Chuỗi 4 ngày! Bị trêu mỗi ngày mà vẫn quay lại đều đặn thì đúng là đam mê thật sự.');
  });
  it('Game: the welcome on opening, the tease on a lost daily attempt (no hint / pity there), the victory on the win card', () => {
    const g = readFileSync('src/core/Game.ts', 'utf8');
    expect(g).toContain('line: this.dailyLines.welcome(streakDay(st))');
    expect(g).toMatch(/const dailyTease = this\.mode === 'daily' \? \{ title: u\.dailyToday, line: this\.dailyLines\.tease\(\{ fails: p\.fails/);
    expect(g).toContain('kidPity ?? dailyTease');
    expect(g).toMatch(/lines: \[\n\s+this\.dailyLines\.victory\(\{ streak: st\.streak, fails: st\.bao \}\),/);
  });
});
