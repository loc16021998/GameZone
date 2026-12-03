/**
 * The shared 50-line excuse bank, the context-aware excuse selector and the "Báo Thủ" titles.
 *   - bank data: 50 lines, unique ids, non-empty text, valid context tags
 *   - lossContexts: every loss tag the game knows maps to ≥ 1 context
 *   - selectExcuse / ExcuseSystem: the line fits the loss (near miss → "so close" lines),
 *     level lines + bank lines are both used, no immediate repeats, unseen lines preferred
 *   - ExcuseDex: unlockedExcuseIds persist (bank lines keep their "ebNN" id)
 *   - evaluateTitles: each title unlocks exactly at its threshold, never lost afterwards
 *   - TitleStore: persistence, sanitize, active title, collectTitleStats from the other stores
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_EXCUSES, BROAD_CONTEXTS, CONTEXTS, EXCUSE_BANK, isBankExcuse, PRIORITY_CONTEXTS } from '../src/data/excuseBank';
import { EXCUSES, type Excuse } from '../src/data/excuses';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { ExcuseDex, excuseId } from '../src/systems/ExcuseDex';
import { fitsLoss, isBaitTrap, isMultiPhaseBoss, isTimingRhythm, lossContexts, MULTI_PHASE_BOSS_LEVELS, priorityContexts, RECENT, selectExcuse, tierFor, type LevelHint } from '../src/systems/ExcuseSelector';
import { ExcuseSystem } from '../src/systems/ExcuseSystem';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import {
  collectTitleStats,
  evaluateTitles,
  FINALE_LEVEL,
  sanitizeTitles,
  TITLE_AT,
  TITLE_IDS,
  TITLES,
  TITLES_KEY,
  TitleStore,
  TWIST_LEVELS,
  type TitleId,
  type TitleSources,
  type TitleStats,
} from '../src/systems/Titles';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { seedRandom } from './harness';

/** deterministic rng (mulberry32) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every loss tag the game knows: the Excuse Book's "heard when" keys + the level lines' own tags. */
const KNOWN_TAGS = [...new Set([...Object.keys(UI_VI.dexWhenTags), ...EXCUSES.map((e) => e.tag)])].filter((t) => t !== 'any');

// ====================================================================== bank data
describe('ExcuseBank data', () => {
  it('has exactly 80 lines (50 general + 7 near_miss + 8 bait_trap + 7 multi_phase_boss + 8 timing_rhythm)', () => {
    expect(EXCUSE_BANK).toHaveLength(80);
  });
  it('ids are unique and stable ("eb01" … "eb80")', () => {
    const ids = EXCUSE_BANK.map((e) => e.id);
    expect(new Set(ids).size).toBe(80);
    ids.forEach((id, i) => expect(id).toBe(`eb${String(i + 1).padStart(2, '0')}`));
  });
  it('every line has non-empty VI text (text === vi) and EN text', () => {
    for (const e of EXCUSE_BANK) {
      expect(e.text.trim().length, e.id).toBeGreaterThan(5);
      expect(e.vi).toBe(e.text);
      expect(e.en.trim().length, e.id).toBeGreaterThan(5);
    }
  });
  it('every line has ≥ 1 valid context tag, no duplicate tags', () => {
    for (const e of EXCUSE_BANK) {
      expect(e.tags.length, e.id).toBeGreaterThanOrEqual(1);
      for (const t of e.tags) expect(CONTEXTS, `${e.id}: ${t}`).toContain(t);
      expect(new Set(e.tags).size, e.id).toBe(e.tags.length);
    }
  });
  it('each of the 5 broad contexts has ≥ 10 lines, the 4 priority groups 7 / 7 / 8 / 8, and a near-miss line exists', () => {
    for (const c of BROAD_CONTEXTS) expect(EXCUSE_BANK.filter((e) => e.tags.includes(c)).length, c).toBeGreaterThanOrEqual(10);
    expect(PRIORITY_CONTEXTS).toEqual(['near_miss', 'multi_phase_boss', 'bait_trap', 'timing_rhythm']);
    expect(EXCUSE_BANK.filter((e) => e.tags.includes('multi_phase_boss'))).toHaveLength(7);
    expect(EXCUSE_BANK.filter((e) => e.tags.includes('timing_rhythm'))).toHaveLength(8);
    expect(EXCUSE_BANK.filter((e) => e.tags.includes('near_miss'))).toHaveLength(7);
    expect(EXCUSE_BANK.filter((e) => e.tags.includes('bait_trap'))).toHaveLength(8);
    expect(EXCUSE_BANK.some((e) => e.tier === 'close')).toBe(true);
  });
  it('bank lines are Excuses that the old level matching can never pick by tag', () => {
    for (const e of EXCUSE_BANK) {
      expect(isBankExcuse(e)).toBe(true);
      expect(e.tag).toBe('bank');
      expect([1, 2, 3, 'close']).toContain(e.tier);
    }
    expect(EXCUSES.some((e) => isBankExcuse(e))).toBe(false);
    expect(ALL_EXCUSES).toHaveLength(EXCUSES.length + 80);
  });
  it('no bank line repeats another line of the game (VI or EN)', () => {
    const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    for (const lang of ['vi', 'en'] as const) {
      const all = ALL_EXCUSES.map((e) => norm(e[lang]));
      expect(new Set(all).size, lang).toBe(all.length);
    }
  });
  it('the Excuse Book can describe every bank context in both languages', () => {
    for (const c of CONTEXTS) {
      expect(UI_VI.bankCtx[c], c).toBeTruthy();
      expect(UI_EN.bankCtx[c], c).toBeTruthy();
    }
  });
});

// ====================================================================== contexts
describe('lossContexts', () => {
  it('every loss tag the game knows maps to ≥ 1 valid context', () => {
    expect(KNOWN_TAGS.length).toBeGreaterThan(60);
    for (const tag of KNOWN_TAGS) {
      const ctx = lossContexts(tag);
      expect(ctx.length, tag).toBeGreaterThanOrEqual(1);
      for (const c of ctx) expect(CONTEXTS).toContain(c);
    }
  });
  it.each([
    ['paradox.quit', 'reverse_input'],
    ['finale.error', 'reverse_input'],
    ['door.push', 'reverse_input'],
    ['time.out', 'timeout_near_miss'],
    ['bell.late', 'timeout_near_miss'],
    ['paradox.stretch', 'timeout_near_miss'],
    ['physics.cat', 'physics_fail'],
    ['tea.spill', 'physics_fail'],
    ['gauntlet.p3.caught', 'caught_sneak'],
    ['hand.called', 'caught_sneak'],
    ['food.wrong', 'confused_rule'],
    ['sheep.miscount', 'confused_rule'],
  ])('%s → %s', (tag, ctx) => {
    expect(lossContexts(tag)).toContain(ctx);
  });
  it('every trap-button loss (FOOLED_TAG) counts as reverse_input', () => {
    for (const tag of KNOWN_TAGS.filter((t) => FOOLED_TAG.test(t) && !/^(boss\.double)/.test(t))) {
      expect(lossContexts(tag), tag).toContain('reverse_input');
    }
  });
  it('a near miss always adds timeout_near_miss (+ the near_miss priority group); an unknown tag falls back to confused_rule', () => {
    expect(lossContexts('physics.cat', true)).toEqual(expect.arrayContaining(['physics_fail', 'timeout_near_miss']));
    expect(lossContexts('zzz.unknown')).toEqual(['confused_rule']);
    // with a near miss the context is known (so close): no fallback needed
    expect(lossContexts('zzz.unknown', true)).toEqual(['timeout_near_miss', 'near_miss']);
  });
});

// ====================================================================== selection
describe('selectExcuse', () => {
  const SAMPLE = ['door.push', 'paradox.quit', 'time.out', 'physics.cat', 'gauntlet.p3.caught', 'food.wrong', 'finale.slow', 'zzz.unknown'];

  it('always returns a line that fits the loss (all known tags × near × fail counts)', () => {
    const r = rng(1);
    for (const tag of KNOWN_TAGS) {
      for (const near of [false, true]) {
        for (const fails of [1, 4, 9]) {
          const { excuse } = selectExcuse({ reasonTag: tag, near, fails, rng: r });
          expect(fitsLoss(excuse, tag, near), `${tag} near=${near} fails=${fails}: ${excuse.vi}`).toBe(true);
        }
      }
    }
  });

  it('level lines follow the fail tier; on a near miss only "close" level lines', () => {
    const r = rng(2);
    for (const tag of SAMPLE) {
      for (const fails of [1, 2, 3, 5, 6, 12]) {
        for (let i = 0; i < 30; i++) {
          const s = selectExcuse({ reasonTag: tag, near: false, fails, rng: r });
          if (s.source !== 'bank') expect(s.excuse.tier, `${tag}@${fails}`).toBe(tierFor(fails));
          const n = selectExcuse({ reasonTag: tag, near: true, fails, rng: r });
          if (n.source !== 'bank') expect(n.excuse.tier, `${tag} near`).toBe('close');
        }
      }
    }
  });

  it('near miss: the bank lines picked are the near_miss group (or "timeout_near_miss" ones once it is used up)', () => {
    const r = rng(3);
    let bank = 0;
    for (const tag of SAMPLE) {
      for (let i = 0; i < 60; i++) {
        const { excuse, source } = selectExcuse({ reasonTag: tag, near: true, fails: 2, rng: r });
        if (source === 'bank') {
          bank++;
          expect(isBankExcuse(excuse) && (excuse.tags.includes('near_miss') || excuse.tags.includes('timeout_near_miss')), excuse.vi).toBe(true);
        }
      }
    }
    expect(bank).toBeGreaterThan(100);
  });

  it('not near: bank lines match the loss context (paradox.quit = a boss trap → multi_phase_boss / bait_trap first, else reverse_input)', () => {
    const r = rng(4);
    for (let i = 0; i < 200; i++) {
      const { excuse, source } = selectExcuse({ reasonTag: 'paradox.quit', near: false, fails: 1, rng: r });
      if (source === 'bank' && isBankExcuse(excuse)) expect(['multi_phase_boss', 'bait_trap', 'reverse_input'].some((t) => excuse.tags.includes(t as never)), excuse.vi).toBe(true);
    }
  });

  it('mixes both sources: the level keeps its voice (~50 %), the bank adds variety (~40 %)', () => {
    for (const tag of ['door.push', 'tea.spill', 'paradox.quit', 'finale.slow']) {
      const ex = new ExcuseSystem();
      seedRandom(5);
      const by = { level: 0, bank: 0, generic: 0 };
      for (let i = 0; i < 500; i++) {
        ex.pick(tag, 3, false);
        by[ex.lastSource]++;
      }
      // a 1-line level pool sits out right after its line was said, hence ≥ 30 % not 50 %
      expect(by.level, tag).toBeGreaterThan(150);
      expect(by.bank, tag).toBeGreaterThan(140);
      expect(by.generic, tag).toBeLessThan(100);
    }
  });

  it('never the same line twice in a row (ExcuseSystem, 400 picks per tag, near and not)', () => {
    seedRandom(6);
    for (const tag of SAMPLE) {
      for (const near of [false, true]) {
        const ex = new ExcuseSystem();
        let prev: Excuse | null = null;
        for (let i = 0; i < 400; i++) {
          const e = ex.pick(tag, 1 + (i % 8), near);
          expect(e, `${tag} near=${near} pick ${i}`).not.toBe(prev);
          prev = e;
        }
      }
    }
  });

  it('a bank line is never repeated within the last RECENT lines (the bank always has fresh ones)', () => {
    seedRandom(7);
    for (const tag of SAMPLE) {
      for (const near of [false, true]) {
        const ex = new ExcuseSystem();
        const shown: Excuse[] = [];
        for (let i = 0; i < 300; i++) {
          const e = ex.pick(tag, 2, near);
          if (isBankExcuse(e)) expect(shown.slice(-RECENT), `${tag} ${e.id}`).not.toContain(e);
          shown.push(e);
        }
      }
    }
  });

  it('when every fitting line was just used, it still answers (but not the last one)', () => {
    const r = rng(8);
    const tag = 'door.push';
    const all = ALL_EXCUSES.filter((e) => fitsLoss(e, tag, false));
    const last = all[all.length - 1];
    for (let i = 0; i < 50; i++) {
      const { excuse } = selectExcuse({ reasonTag: tag, near: false, fails: 1, recent: [...all.slice(0, -1), last], rng: r });
      expect(excuse).toBeTruthy();
      expect(excuse).not.toBe(last);
    }
  });

  it('prefers excuses not yet in the Excuse Book', () => {
    const r = rng(9);
    const pool = ALL_EXCUSES.filter((e) => fitsLoss(e, 'physics.cat', false));
    const unseen = new Set(pool.filter((_, i) => i % 4 === 0));
    let hits = 0;
    for (let i = 0; i < 400; i++) {
      const { excuse } = selectExcuse({ reasonTag: 'physics.cat', near: false, fails: 1, seen: (e) => !unseen.has(e), rng: r });
      if (unseen.has(excuse)) hits++;
    }
    expect(hits / 400).toBeGreaterThan(0.45);
  });

  it('is deterministic for a given rng', () => {
    const a = Array.from({ length: 20 }, (_, i) => selectExcuse({ reasonTag: SAMPLE[i % SAMPLE.length], near: i % 3 === 0, fails: i, rng: rng(42 + i) }).excuse);
    const b = Array.from({ length: 20 }, (_, i) => selectExcuse({ reasonTag: SAMPLE[i % SAMPLE.length], near: i % 3 === 0, fails: i, rng: rng(42 + i) }).excuse);
    expect(a).toEqual(b);
  });
});

// ====================================================================== ExcuseDex (unlockedExcuseIds)
describe('ExcuseDex with the shared bank', () => {
  beforeEach(() => localStorage.clear());

  it('bank lines keep their own id; level lines keep their content hash', () => {
    expect(excuseId(EXCUSE_BANK[6])).toBe('eb07');
    const ids = ALL_EXCUSES.map(excuseId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('records and persists unlockedExcuseIds, counting both level and bank lines', () => {
    const dex = new ExcuseDex();
    expect(dex.total).toBe(ALL_EXCUSES.length);
    dex.record(EXCUSE_BANK[0], 0.3, '01-shy-button');
    dex.record(EXCUSE_BANK[0], 0.9, '02-class-nap');
    dex.record(EXCUSES[0], 0.1, '01-shy-button');
    expect(dex.found).toBe(2);
    expect(dex.unlockedIds).toEqual(expect.arrayContaining(['eb01', excuseId(EXCUSES[0])]));
    const again = new ExcuseDex();
    expect(again.found).toBe(2);
    expect(again.unlockedIds).toContain('eb01');
    expect(again.get(EXCUSE_BANK[0])?.n).toBe(2);
    expect(again.get(EXCUSE_BANK[0])?.worst).toBe(0.9);
  });
});

// ====================================================================== titles
const ZERO: TitleStats = {
  totalFails: 0,
  nearMissCount: 0,
  trappedButtonCount: 0,
  maxConsecutiveFailsOnLevel: 0,
  unlockedExcuseCount: 0,
  retryStreakWins: 0,
  clearedTwistLevels: 0,
  completedFinale: false,
};

/** For each title: the stats just below its threshold and exactly at it. */
const EDGES: Record<TitleId, [Partial<TitleStats>, Partial<TitleStats>]> = {
  apprentice: [{ totalFails: 0 }, { totalFails: TITLE_AT.apprentice }],
  almost: [{ nearMissCount: TITLE_AT.almost - 1 }, { nearMissCount: TITLE_AT.almost }],
  button_victim: [{ trappedButtonCount: TITLE_AT.button_victim - 1 }, { trappedButtonCount: TITLE_AT.button_victim }],
  spiritual: [{ maxConsecutiveFailsOnLevel: TITLE_AT.spiritual - 1 }, { maxConsecutiveFailsOnLevel: TITLE_AT.spiritual }],
  excuse_king: [{ unlockedExcuseCount: TITLE_AT.excuse_king - 1 }, { unlockedExcuseCount: TITLE_AT.excuse_king }],
  comeback: [{ retryStreakWins: TITLE_AT.comeback - 1 }, { retryStreakWins: TITLE_AT.comeback }],
  rebel: [{ clearedTwistLevels: TITLE_AT.rebel - 1 }, { clearedTwistLevels: TITLE_AT.rebel }],
  legend: [{ completedFinale: false }, { completedFinale: true }],
};

describe('Báo Thủ titles: definitions', () => {
  it('8 titles, unique ids, ranks 1..8, names + how-to in VI and EN', () => {
    expect(TITLES).toHaveLength(8);
    expect(new Set(TITLE_IDS).size).toBe(8);
    expect(TITLES.map((t) => t.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const t of TITLES) {
      expect(t.name.vi && t.name.en && t.need.vi && t.need.en && t.icon, t.id).toBeTruthy();
    }
    expect(TITLES.map((t) => t.name.vi)).toEqual([
      'Tập Sự Cà Nhắc',
      'Chuyên Gia Suýt Thắng',
      'Nạn Nhân Của Nút Bấm',
      'Báo Thủ Hệ Tâm Linh',
      'Vua Bào Chữa Không Nghỉ',
      'Chiến Thần Gỡ Gạc',
      'Kẻ Phản Kháng Quy Luật',
      'Huyền Thoại Bình Tĩnh Giả Tạo',
    ]);
  });
  it('the twist / boss list only names real levels, and the finale is level 40 (the extra pack after it never takes its place)', () => {
    const ids = levelRegistry.ids();
    for (const id of TWIST_LEVELS) expect(ids, id).toContain(id);
    expect(ids[39]).toBe(FINALE_LEVEL);
    expect(ids.indexOf(FINALE_LEVEL)).toBe(39);
  });
  it('the 15-excuse title is reachable from the shared bank alone', () => {
    expect(EXCUSE_BANK.length).toBeGreaterThanOrEqual(TITLE_AT.excuse_king);
  });
});

describe('evaluateTitles', () => {
  it('fresh player: no title, no active title', () => {
    expect(evaluateTitles(ZERO)).toEqual({ unlocked: [], newlyUnlocked: [], active: null });
  });

  it.each(TITLE_IDS)('%s: locked just below its threshold, unlocked exactly at it', (id) => {
    const [below, at] = EDGES[id];
    expect(evaluateTitles({ ...ZERO, ...below }).unlocked).not.toContain(id);
    const ev = evaluateTitles({ ...ZERO, ...at });
    expect(ev.unlocked).toContain(id);
    expect(ev.newlyUnlocked).toContain(id);
    // each threshold unlocks only its own title
    expect(ev.unlocked).toEqual([id]);
  });

  it('already-owned titles are not "new" again', () => {
    const ev = evaluateTitles({ ...ZERO, totalFails: 4, nearMissCount: 3 }, ['apprentice']);
    expect(ev.unlocked).toEqual(['apprentice', 'almost']);
    expect(ev.newlyUnlocked).toEqual(['almost']);
  });

  it('never loses a title: smaller stats (a level reset, a new device stat) keep what was owned', () => {
    const all = evaluateTitles({ ...ZERO, ...Object.assign({}, ...TITLE_IDS.map((id) => EDGES[id][1])) });
    expect(all.unlocked).toEqual(TITLE_IDS);
    const after = evaluateTitles(ZERO, all.unlocked);
    expect(after.unlocked).toEqual(TITLE_IDS);
    expect(after.newlyUnlocked).toEqual([]);
    expect(after.active).toBe('legend');
  });

  it('active = highest rank owned; unknown / duplicate ids in the saved list are ignored', () => {
    const ev = evaluateTitles({ ...ZERO, totalFails: 1, trappedButtonCount: 5 }, ['nope', 'apprentice', 'apprentice']);
    expect(ev.unlocked).toEqual(['apprentice', 'button_victim']);
    expect(ev.active).toBe('button_victim');
  });
});

// ====================================================================== store + stats collection
const SRC = (o: Partial<TitleSources> = {}): TitleSources => ({
  locker: { fails: 0, near: 0, fooled: 0, bonus: 0, finale: 0 },
  currentStreak: 0,
  hallStreak: 0,
  excusesFound: 0,
  isCleared: () => false,
  dailyBestStreak: 0,
  ...o,
});

describe('TitleStore + collectTitleStats', () => {
  beforeEach(() => localStorage.clear());

  it('unlocks, persists and reloads the unlocked list + active title', () => {
    const s = new TitleStore();
    const got = s.update(collectTitleStats(s, SRC({ locker: { fails: 3, near: 3, fooled: 0, bonus: 0, finale: 0 } })));
    expect(got.map((t) => t.id)).toEqual(['apprentice', 'almost']);
    expect(s.active?.id).toBe('almost');
    const again = new TitleStore();
    expect(again.unlocked).toEqual(['apprentice', 'almost']);
    expect(again.active?.id).toBe('almost');
    // nothing new → no toast, nothing saved
    expect(again.update(collectTitleStats(again, SRC({ locker: { fails: 3, near: 3, fooled: 0, bonus: 0, finale: 0 } })))).toEqual([]);
  });

  it('resetting a level (it is no longer cleared, its fails gone) keeps every title', () => {
    const s = new TitleStore();
    let cleared = new Set([...TWIST_LEVELS]);
    s.update(collectTitleStats(s, SRC({ isCleared: (id) => cleared.has(id), locker: { fails: 20, near: 5, fooled: 4, bonus: 0, finale: 1 } })));
    expect(s.has('rebel') && s.has('legend')).toBe(true);
    cleared = new Set();
    expect(s.update(collectTitleStats(s, SRC({ isCleared: (id) => cleared.has(id) })))).toEqual([]);
    expect(new TitleStore().unlocked).toEqual(expect.arrayContaining(['apprentice', 'almost', 'button_victim', 'rebel', 'legend']));
  });

  it('"Báo Thủ Hệ Tâm Linh": the longest streak on one level is remembered after the streak ends', () => {
    const s = new TitleStore();
    for (let n = 1; n <= 4; n++) s.recordStreak(n);
    expect(s.update(collectTitleStats(s, SRC({ currentStreak: 0 })))).toEqual([]);
    s.recordStreak(2); // a later, shorter streak doesn't lower the max
    expect(s.data.maxStreak).toBe(4);
    s.recordStreak(5);
    expect(s.update(collectTitleStats(s, SRC())).map((t) => t.id)).toEqual(['spiritual']);
    // the Hall of Fame streak record also counts (players from before titles existed)
    localStorage.clear();
    const old = new TitleStore();
    expect(old.update(collectTitleStats(old, SRC({ hallStreak: 6 }))).map((t) => t.id)).toEqual(['spiritual']);
  });

  it('"Chiến Thần Gỡ Gạc": wins right after a Retry, persisted', () => {
    const s = new TitleStore();
    s.recordRetryWin();
    s.recordRetryWin();
    expect(s.update(collectTitleStats(s, SRC()))).toEqual([]);
    const reloaded = new TitleStore();
    reloaded.recordRetryWin();
    expect(reloaded.update(collectTitleStats(reloaded, SRC())).map((t) => t.id)).toEqual(['comeback']);
  });

  it('"Kẻ Phản Kháng Quy Luật": twist / boss levels cleared + bonus rounds won', () => {
    const s = new TitleStore();
    const two = new Set(TWIST_LEVELS.slice(0, 2));
    expect(collectTitleStats(s, SRC({ isCleared: (id) => two.has(id) })).clearedTwistLevels).toBe(2);
    expect(collectTitleStats(s, SRC({ isCleared: (id) => id === '01-shy-button' })).clearedTwistLevels).toBe(0);
    const st = collectTitleStats(s, SRC({ isCleared: (id) => two.has(id), locker: { fails: 0, near: 0, fooled: 0, bonus: 1, finale: 0 } }));
    expect(st.clearedTwistLevels).toBe(3);
    expect(s.update(st).map((t) => t.id)).toEqual(['rebel']);
  });

  it('"Huyền Thoại": the finale cleared, the locker finale stat, or a 7-day daily streak', () => {
    const s = new TitleStore();
    expect(collectTitleStats(s, SRC()).completedFinale).toBe(false);
    expect(collectTitleStats(s, SRC({ isCleared: (id) => id === FINALE_LEVEL })).completedFinale).toBe(true);
    expect(collectTitleStats(s, SRC({ locker: { fails: 0, near: 0, fooled: 0, bonus: 0, finale: 1 } })).completedFinale).toBe(true);
    expect(collectTitleStats(s, SRC({ dailyBestStreak: 6 })).completedFinale).toBe(false);
    expect(collectTitleStats(s, SRC({ dailyBestStreak: 7 })).completedFinale).toBe(true);
  });

  it('the excuse title counts distinct excuses from the Dex (bank lines included)', () => {
    const dex = new ExcuseDex();
    EXCUSE_BANK.slice(0, TITLE_AT.excuse_king - 1).forEach((e) => dex.record(e, 0, 'x'));
    const s = new TitleStore();
    expect(s.update(collectTitleStats(s, SRC({ excusesFound: dex.found })))).toEqual([]);
    dex.record(EXCUSE_BANK[0], 0, 'x'); // heard again: not a new one
    expect(s.update(collectTitleStats(s, SRC({ excusesFound: dex.found })))).toEqual([]);
    dex.record(EXCUSE_BANK[TITLE_AT.excuse_king], 0, 'x');
    expect(s.update(collectTitleStats(s, SRC({ excusesFound: dex.found }))).map((t) => t.id)).toEqual(['excuse_king']);
  });

  it('a hand-picked active title is kept when a higher one unlocks', () => {
    const s = new TitleStore();
    s.update(collectTitleStats(s, SRC({ locker: { fails: 1, near: 3, fooled: 0, bonus: 0, finale: 0 } })));
    expect(s.setActive('apprentice')).toBe(true);
    s.update(collectTitleStats(s, SRC({ locker: { fails: 1, near: 3, fooled: 3, bonus: 0, finale: 0 } })));
    expect(s.has('button_victim')).toBe(true);
    expect(s.active?.id).toBe('apprentice');
    expect(new TitleStore().active?.id).toBe('apprentice');
    expect(s.setActive('legend')).toBe(false); // not owned
  });

  it('sanitize: garbage / tampered saves never crash and never invent titles', () => {
    for (const raw of [null, 42, 'x', [], { unlocked: 'apprentice' }, { unlocked: [1, null, 'hacker'], active: 'legend', retryWins: -5, maxStreak: 'NaN' }]) {
      const d = sanitizeTitles(raw);
      expect(d.unlocked).toEqual([]);
      expect(d.active).toBeNull();
      expect(d.retryWins).toBe(0);
      expect(d.maxStreak).toBe(0);
    }
    const d = sanitizeTitles({ unlocked: ['legend', 'apprentice', 'legend'], active: 'almost', retryWins: 2.7, pinned: true });
    expect(d.unlocked).toEqual(['apprentice', 'legend']);
    expect(d.active).toBe('legend'); // "almost" isn't owned → best owned
    expect(d.retryWins).toBe(2);
    localStorage.setItem(TITLES_KEY, '{broken json');
    expect(new TitleStore().unlocked).toEqual([]);
  });
});

// ====================================================================== the 15 tagged lines (near_miss / bait_trap)
describe('priority groups: near_miss + bait_trap', () => {
  const NEAR = [
    "99% rồi, đoạn còn lại chỉ là thủ tục hành chính thôi—tính ra tôi đã thắng trong lòng!",
    'Vạch đích tự dưng lùi lại nửa bước, không phải tôi thiếu chính xác đâu.',
    'Sát nút thế này là do màn hình hơi ngắn, chứ thêm 2 milimet nữa là qua rồi.',
    "Thua ở giây cuối để kiểm tra độ bền của nút 'Thử lại ngay' thôi mà.",
    'Pha này hơi vội nên nhường vạch đích một nhịp cho nó đỡ áp lực.',
    'Gần thắng quá nên ngón tay hơi rung vì... hồi hộp thay cho cái bẫy.',
    'Đang tính đường đi đẹp thì đích đến đổi ý lúc nào không hay!',
  ];
  const BAIT = [
    'Bấm nhầm nút mồi là để test xem bẫy có hoạt động đúng thiết kế không.',
    'Cái bẫy này ngụy trang kín quá, ai mà đoán được nó biết giả vờ hiền lành!',
    'Tay tôi không bấm nhầm, chỉ là cái nút bẫy nhảy ra chặn đầu quá bất ngờ.',
    "Chạm thử cái bẫy xem độ 'đau' thế nào trước khi đi đường thật.",
    'Nút thật và nút bẫy trông y hệt nhau—lỗi tại khâu thiết kế đánh đố tâm lý!',
    'Phản xạ hơi nhanh quá nên chạm nhầm vào cú lừa đi ngang qua.',
    'Tưởng nút mồi là cú lừa cấp 1, ai ngờ là cú lừa lồng trong cú lừa.',
    'Thua vì bẫy một lần cho nhớ, lần sau sẽ... tiếp tục cảnh giác với mọi thứ trên màn hình.',
  ];
  const tagged = (c: 'near_miss' | 'bait_trap') => EXCUSE_BANK.filter((e) => e.tags.includes(c));

  it('the 15 lines are in the bank word for word, eb51–eb65, with their tag, an EN line, near-miss tier for near_miss', () => {
    expect(tagged('near_miss').map((e) => e.vi)).toEqual(NEAR);
    expect(tagged('bait_trap').map((e) => e.vi)).toEqual(BAIT);
    expect([...tagged('near_miss'), ...tagged('bait_trap')].map((e) => e.id)).toEqual(Array.from({ length: 15 }, (_, i) => `eb${51 + i}`));
    for (const e of tagged('near_miss')) expect(e.tier).toBe('close');
    for (const e of [...tagged('near_miss'), ...tagged('bait_trap')]) {
      expect(e.tags, e.id).toHaveLength(1);
      expect(e.en.length, e.id).toBeGreaterThan(10);
    }
    // no duplicate id / content anywhere in the game (the whole book: level lines + bank)
    expect(new Set(ALL_EXCUSES.map(excuseId)).size).toBe(ALL_EXCUSES.length);
  });

  it('loss → priority contexts: a near miss → near_miss; fakes / decoys / baits → bait_trap; others → none', () => {
    for (const tag of ['trick', 'trick.fake', 'mixed.fake', 'hook.bait', 'bell.fake', 'door.push', 'level.trap', 'x.decoy']) {
      expect(isBaitTrap(tag), tag).toBe(true);
      expect(lossContexts(tag), tag).toContain('bait_trap');
    }
    for (const tag of ['time.out', 'physics.cat', 'gauntlet.p3.caught', 'sheep.miscount', 'trapeze', 'baited.x']) expect(isBaitTrap(tag), tag).toBe(false);
    expect(priorityContexts('time.out', true)).toEqual(['near_miss']);
    expect(priorityContexts('trick', false)).toEqual(['bait_trap']);
    expect(priorityContexts('trick', true)).toEqual(['near_miss', 'bait_trap']);
    expect(priorityContexts('time.out', false)).toEqual([]);
    // the priority group is never the only context: the broad one is there too
    expect(lossContexts('trick')).toContain('reverse_input');
  });

  /** 400 picks through the real ExcuseSystem (recent-list kept between picks) */
  const run = (tag: string, near: boolean, seed: number) => {
    seedRandom(seed);
    const ex = new ExcuseSystem();
    const out: { e: Excuse; source: string }[] = [];
    for (let i = 0; i < 400; i++) {
      const e = ex.pick(tag, 3, near);
      out.push({ e, source: ex.lastSource });
    }
    return out;
  };
  const isIn = (e: Excuse, c: 'near_miss' | 'bait_trap') => isBankExcuse(e) && e.tags.includes(c);

  it('a near miss: every pick that is not the level\'s own line comes from near_miss first', () => {
    for (const tag of ['time.out', 'physics.cat', 'gauntlet.p3.caught', 'zzz.unknown']) {
      const picks = run(tag, true, 11).filter((p) => p.source !== 'level');
      expect(picks.length, tag).toBeGreaterThan(150);
      const share = picks.filter((p) => isIn(p.e, 'near_miss')).length / picks.length;
      expect(share, tag).toBeGreaterThan(0.95);
    }
  });

  it('a bait / trap loss: every pick that is not the level\'s own line comes from bait_trap first', () => {
    for (const tag of ['trick', 'mixed.fake', 'hook.bait', 'door.push', 'level.trap']) {
      const picks = run(tag, false, 12).filter((p) => p.source !== 'level');
      expect(picks.length, tag).toBeGreaterThan(150);
      expect(picks.filter((p) => isIn(p.e, 'bait_trap')).length / picks.length, tag).toBeGreaterThan(0.95);
    }
  });

  it('near miss on a trap: near_miss wins; the level still keeps its voice (≥ 30 %)', () => {
    const all = run('trick', true, 13);
    const other = all.filter((p) => p.source !== 'level');
    expect(other.filter((p) => isIn(p.e, 'near_miss')).length / other.length).toBeGreaterThan(0.95);
    expect(run('trick', false, 14).filter((p) => p.source === 'level').length).toBeGreaterThan(120);
  });

  it('never the same line twice in a row, and all 7 / 8 lines get used', () => {
    for (const [tag, near, c] of [['time.out', true, 'near_miss'], ['trick', false, 'bait_trap']] as const) {
      const picks = run(tag, near, 15);
      for (let i = 1; i < picks.length; i++) expect(picks[i].e, `${tag} #${i}`).not.toBe(picks[i - 1].e);
      expect(new Set(picks.filter((p) => isIn(p.e, c)).map((p) => p.e)).size).toBe(c === 'near_miss' ? 7 : 8);
    }
  });

  it('other losses never get the priority lines', () => {
    for (const tag of ['time.out', 'physics.cat', 'sheep.miscount', 'gauntlet.p3.caught']) {
      for (const p of run(tag, false, 16)) expect(isIn(p.e, 'near_miss') || isIn(p.e, 'bait_trap'), tag).toBe(false);
    }
  });

  it('deterministic with an injected rng; the recent list is honoured', () => {
    const pick = (seed: number) => {
      const r = rng(seed);
      return Array.from({ length: 20 }, () => selectExcuse({ reasonTag: 'trick', near: false, fails: 2, rng: r }).excuse.vi);
    };
    expect(pick(21)).toEqual(pick(21));
    const recent = tagged('bait_trap').slice(0, 5);
    for (let i = 0; i < 50; i++) {
      const { excuse, source } = selectExcuse({ reasonTag: 'trick', near: false, fails: 2, recent, rng: rng(100 + i) });
      if (source === 'bank') expect(recent.includes(excuse as never), excuse.vi).toBe(false);
    }
  });

  it('the Excuse Book can describe the 2 new contexts', () => {
    expect(UI_VI.bankCtx.near_miss).toBe('thua sát vạch đích');
    expect(UI_VI.bankCtx.bait_trap).toBe('dính nút mồi / bẫy');
    expect(UI_EN.bankCtx.near_miss).toBeTruthy();
    expect(UI_EN.bankCtx.bait_trap).toBeTruthy();
  });
});

// ====================================================================== multi_phase_boss + timing_rhythm (by level kind)
describe('priority groups by level kind: multi_phase_boss + timing_rhythm', () => {
  const BOSS = [
    'Qua 2 pha đầu dễ như ăn kẹo, pha 3 tự dưng boss đổi luật như đổi mood!',
    'Boss không thắng bằng sức mạnh, chỉ thắng bằng cách... diễn kịch đánh lạc hướng.',
    'Đang tính đòn kết liễu ở pha cuối thì boss lòi ra thêm một chiêu trêu ngươi.',
    'Thua boss pha này là để dò trước pattern cho lần sau chứ chưa hề tung hết nội lực.',
    'Cái boss này có tật xấu là đánh xong một pha lại giả vờ hết máu rồi đánh lén.',
    'Pha trước còn mượt mà, sang pha sau tự dưng mọi nút bấm đều có ý kiến riêng.',
    'Boss gian lận giờ cao su—pha này lẽ ra phải kết thúc từ 3 giây trước rồi!',
  ];
  const TIMING = [
    'Nhịp đếm của game lệch 0.1 giây so với nhịp đập của trái tim tôi!',
    'Không phải bấm chậm hay bấm nhanh, chỉ là đồng hồ bấm giờ đang chạy sai múi giờ.',
    'Đang bắt nhịp chuẩn thì nhạc nền đổi điệu—ai mà theo kịp được!',
    'Canh chuẩn từng mili-giây rồi, chỉ thiếu mỗi việc cái nút chịu hợp tác đúng lúc.',
    'Màn tính giờ gì mà bắt vừa giữ nhịp vừa giữ bình tĩnh—quá tải cho một người chơi hệ cảm xúc.',
    'Hết giờ sớm hơn dự kiến là do thời gian trôi nhanh hơn bình thường khi đang tập trung.',
    "Lệch nhịp nhẹ một cái là thành pha 'nhảy múa' ngoài kế hoạch ngay.",
    'Màn nhịp điệu này sinh ra để thử thách độ lì của ngón tay chứ không phải tai nghe nhạc.',
  ];
  type G = 'multi_phase_boss' | 'timing_rhythm' | 'near_miss' | 'bait_trap';
  const tagged = (c: G) => EXCUSE_BANK.filter((e) => e.tags.includes(c));
  const isIn = (e: Excuse, c: G) => isBankExcuse(e) && e.tags.includes(c);
  const defs = levelRegistry.list();
  const L = (id: string): LevelHint => {
    const d = defs.find((x) => x.id === id)!;
    return { id: d.id, mechanic: d.mechanic };
  };
  const run = (tag: string, near: boolean, level: LevelHint | undefined, seed: number, n = 400) => {
    seedRandom(seed);
    const ex = new ExcuseSystem();
    return Array.from({ length: n }, () => {
      const e = ex.pick(tag, 3, near, undefined, level);
      return { e, source: ex.lastSource };
    });
  };
  const share = (picks: { e: Excuse; source: string }[], c: G) => {
    const other = picks.filter((p) => p.source !== 'level');
    return other.filter((p) => isIn(p.e, c)).length / Math.max(1, other.length);
  };

  it('the 15 lines are in the bank word for word, eb66–eb80, one tag each, EN lines, unique in the whole book', () => {
    expect(tagged('multi_phase_boss').map((e) => e.vi)).toEqual(BOSS);
    expect(tagged('timing_rhythm').map((e) => e.vi)).toEqual(TIMING);
    expect([...tagged('multi_phase_boss'), ...tagged('timing_rhythm')].map((e) => e.id)).toEqual(Array.from({ length: 15 }, (_, i) => `eb${66 + i}`));
    for (const e of [...tagged('multi_phase_boss'), ...tagged('timing_rhythm')]) {
      expect(e.tags, e.id).toHaveLength(1);
      expect(e.en.length, e.id).toBeGreaterThan(10);
    }
    expect(new Set(ALL_EXCUSES.map(excuseId)).size).toBe(ALL_EXCUSES.length);
    const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    expect(new Set(ALL_EXCUSES.map((e) => norm(e.vi))).size).toBe(ALL_EXCUSES.length);
  });

  it('which levels count: the 3 multi-phase bosses; the timing levels (mechanic) + their tags; not plain time-outs elsewhere', () => {
    expect([...MULTI_PHASE_BOSS_LEVELS].every((id) => defs.some((d) => d.id === id))).toBe(true);
    for (const id of MULTI_PHASE_BOSS_LEVELS) expect(isMultiPhaseBoss('time.out', L(id)), id).toBe(true);
    for (const tag of ['gauntlet.p3.caught', 'paradox.stretch', 'finale.yes']) expect(isMultiPhaseBoss(tag), tag).toBe(true);
    expect(isMultiPhaseBoss('boss.caught', L('20-boss-watch'))).toBe(false); // one rule only: a timing level
    const timing = defs.filter((d) => d.mechanic === 'timing').map((d) => d.id);
    expect(timing.length).toBeGreaterThanOrEqual(6);
    for (const id of timing) expect(isTimingRhythm('time.out', L(id)), id).toBe(true);
    for (const tag of ['timing.caught', 'boss.sneeze', 'hand.slow', 'bell.late', 'nail.ouch', 'pour.over', 'paradox.stretch']) expect(isTimingRhythm(tag), tag).toBe(true);
    // a plain time-out in a non-timing level is NOT a rhythm loss
    expect(isTimingRhythm('time.out', L('03-pho-delivery'))).toBe(false);
    expect(isTimingRhythm('time.out')).toBe(false);
    // order: near_miss → multi_phase_boss → bait_trap → timing_rhythm
    expect(priorityContexts('paradox.stretch', true, L('39-paradox-cup'))).toEqual(['near_miss', 'multi_phase_boss', 'timing_rhythm']);
    expect(priorityContexts('gauntlet.p2.plus', false, L('38-boss-gauntlet'))).toEqual(['multi_phase_boss', 'bait_trap']);
    expect(lossContexts('time.out', false, L('02-class-nap'))).toContain('timing_rhythm');
  });

  it('a multi-phase boss loss: every pick that is not the level\'s own line comes from multi_phase_boss first', () => {
    for (const [tag, id] of [['gauntlet.p3.caught', '38-boss-gauntlet'], ['paradox.quit', '39-paradox-cup'], ['finale.slow', '40-grand-finale'], ['time.out', '40-grand-finale']] as const) {
      const picks = run(tag, false, L(id), 31);
      expect(picks.filter((p) => p.source !== 'level').length, tag).toBeGreaterThan(150);
      expect(share(picks, 'multi_phase_boss'), `${id} ${tag}`).toBeGreaterThan(0.95);
    }
  });

  it('a timing / rhythm loss: every pick that is not the level\'s own line comes from timing_rhythm first', () => {
    for (const [tag, id] of [['time.out', '02-class-nap'], ['boss.sneeze', '20-boss-watch'], ['bell.late', '30-school-bell'], ['nail.slow', '33-nail-clip'], ['hand.called', '28-raise-hand']] as const) {
      const picks = run(tag, false, L(id), 32);
      expect(share(picks, 'timing_rhythm'), `${id} ${tag}`).toBeGreaterThan(0.95);
    }
  });

  it('priority order holds: a near miss in a boss level → near_miss; a bait in the boss → boss first', () => {
    expect(share(run('gauntlet.p3.caught', true, L('38-boss-gauntlet'), 33), 'near_miss')).toBeGreaterThan(0.95);
    expect(share(run('gauntlet.p2.plus', false, L('38-boss-gauntlet'), 34), 'multi_phase_boss')).toBeGreaterThan(0.95);
  });

  it('when a group is used up it falls back to the next applicable group, then the general bank', () => {
    const r = rng(40);
    // every boss line was said recently → the bait group of this boss trap takes over
    const recentBoss = tagged('multi_phase_boss');
    for (let i = 0; i < 40; i++) {
      const { excuse, source } = selectExcuse({ reasonTag: 'gauntlet.p2.plus', near: false, fails: 2, recent: recentBoss, rng: r, level: L('38-boss-gauntlet') });
      if (source === 'bank') expect(isIn(excuse, 'bait_trap'), excuse.vi).toBe(true);
    }
    // a timing level with all its timing lines just said → the general bank (lines that fit the loss)
    const recentTiming = tagged('timing_rhythm');
    for (let i = 0; i < 40; i++) {
      const { excuse, source } = selectExcuse({ reasonTag: 'time.out', near: false, fails: 2, recent: recentTiming, rng: r, level: L('02-class-nap') });
      if (source === 'bank') {
        expect(isIn(excuse, 'timing_rhythm'), excuse.vi).toBe(false);
        expect(fitsLoss(excuse, 'time.out', false, L('02-class-nap')), excuse.vi).toBe(true);
      }
    }
  });

  it('never the same line twice in a row, all lines get used, and the level keeps its voice', () => {
    for (const [tag, id, c, n] of [['gauntlet.p1.late', '38-boss-gauntlet', 'multi_phase_boss', 7], ['time.out', '02-class-nap', 'timing_rhythm', 8]] as const) {
      const picks = run(tag, false, L(id), 35);
      for (let i = 1; i < picks.length; i++) expect(picks[i].e, `${id} #${i}`).not.toBe(picks[i - 1].e);
      expect(new Set(picks.filter((p) => isIn(p.e, c)).map((p) => p.e)).size, id).toBe(n);
    }
    expect(run('time.out', false, L('02-class-nap'), 36).filter((p) => p.source === 'level').length).toBeGreaterThan(120);
  });

  it('no level info + an unrelated tag → no boss / rhythm lines; deterministic with rng', () => {
    for (const p of run('physics.cat', false, undefined, 37)) expect(isIn(p.e, 'multi_phase_boss') || isIn(p.e, 'timing_rhythm')).toBe(false);
    const seq = (seed: number) => {
      const r = rng(seed);
      return Array.from({ length: 15 }, () => selectExcuse({ reasonTag: 'time.out', near: false, fails: 2, rng: r, level: L('30-school-bell') }).excuse.vi);
    };
    expect(seq(77)).toEqual(seq(77));
  });

  it('the Excuse Book can describe the 2 new contexts', () => {
    expect(UI_VI.bankCtx.multi_phase_boss).toBe('boss nhiều pha');
    expect(UI_VI.bankCtx.timing_rhythm).toBe('canh giờ / giữ nhịp');
    expect(UI_EN.bankCtx.multi_phase_boss).toBeTruthy();
    expect(UI_EN.bankCtx.timing_rhythm).toBeTruthy();
  });
});
