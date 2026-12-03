/**
 * Data behind the level select screen and the playtest panel (pure, unit-tested in tests/level-board.test.ts):
 *
 *   levelCards()      one card per level: number, title, state (cleared / open / locked), lifetime fails,
 *                     best time, bad-luck level. `unlockAll` = the Dev/Test quick unlock (memory only:
 *                     the saved progress is never touched by it)
 *   titleSummary()    the "Báo Thủ" header: active title, n / 8 owned, the next title to aim for
 *   playtestSummary() totals (plays, wins, fails, near-miss rate, play time), the TOP FAILED levels and the
 *                     clear rate of every level, from PlayMetrics data
 *   resetTestData()   wipes EVERY key of the game from localStorage (between two testers on one phone)
 */
import { nhoLevel, type NhoLevel } from './LevelReport';
import type { LevelStats } from './PlayMetrics';
import { TITLES, type TitleDef } from './Titles';

// ------------------------------------------------------------------ level cards
export type CardState = 'cleared' | 'open' | 'locked';

export interface LevelCardData {
  index: number;
  id: string;
  title: string;
  mechanic: string;
  state: CardState;
  fails: number;
  best?: number;
  nho: NhoLevel;
}

export interface ProgressView {
  isCleared(id: string): boolean;
  isUnlocked(index: number): boolean;
  fails(id: string): number;
  best(id: string): number | undefined;
}

export function levelCards(defs: readonly { id: string; mechanic: string; title: string }[], p: ProgressView, unlockAll = false): LevelCardData[] {
  return defs.map((d, index) => {
    const fails = Math.max(0, Math.floor(p.fails(d.id) || 0));
    const state: CardState = p.isCleared(d.id) ? 'cleared' : unlockAll || p.isUnlocked(index) ? 'open' : 'locked';
    return { index, id: d.id, title: d.title, mechanic: d.mechanic, state, fails, best: p.best(d.id), nho: nhoLevel(fails) };
  });
}

/** "Thua: 7 lần" / "Chưa thua pha nào" (templates from i18n). */
export function failBadge(fails: number, t: { failsN: string; failsZero: string }): string {
  return fails > 0 ? t.failsN.replace('{n}', String(fails)) : t.failsZero;
}

// ------------------------------------------------------------------ Báo Thủ header
export interface TitleSummary {
  active: TitleDef | null;
  owned: number;
  total: number;
  /** the lowest-rank title not owned yet (what to aim for next), null when all are owned */
  next: TitleDef | null;
}

export function titleSummary(unlocked: readonly string[], active: TitleDef | null): TitleSummary {
  const owned = TITLES.filter((t) => unlocked.includes(t.id));
  return { active, owned: owned.length, total: TITLES.length, next: TITLES.find((t) => !unlocked.includes(t.id)) ?? null };
}

// ------------------------------------------------------------------ playtest stats
export interface LevelRow {
  id: string;
  /** 0-based position in the level order (-1 = not in this build, e.g. the warm-up) */
  index: number;
  attempts: number;
  wins: number;
  fails: number;
  near: number;
  quits: number;
  /** wins / attempts (0 when never played) */
  clearRate: number;
}

export interface PlaytestSummary {
  attempts: number;
  wins: number;
  fails: number;
  quits: number;
  near: number;
  /** near misses / fails (how many losses were "so close") */
  nearRate: number;
  /** wins / attempts */
  winRate: number;
  /** seconds of live play */
  playTime: number;
  /** levels with ≥ 1 fail, most fails first (ties: lower clear rate, then level order) */
  topFailed: LevelRow[];
  /** every level of `order` that was played, in level order */
  perLevel: LevelRow[];
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

export function playtestSummary(levels: Readonly<Record<string, LevelStats>>, order: readonly string[], top = 5): PlaytestSummary {
  const rows: LevelRow[] = Object.entries(levels).map(([id, l]) => {
    const attempts = num(l?.attempts);
    const wins = Math.min(num(l?.wins), attempts || num(l?.wins));
    return {
      id,
      index: order.indexOf(id),
      attempts,
      wins,
      fails: num(l?.fails),
      near: num(l?.near),
      quits: num(l?.quits),
      clearRate: attempts ? Math.min(1, wins / attempts) : 0,
    };
  });
  const sum = (k: keyof LevelRow) => rows.reduce((s, r) => s + (r[k] as number), 0);
  const attempts = sum('attempts');
  const wins = sum('wins');
  const fails = sum('fails');
  const near = sum('near');
  const playTime = Object.values(levels).reduce((s, l) => s + num(l?.playTime), 0);
  const ord = (r: LevelRow) => (r.index < 0 ? Infinity : r.index);
  const topFailed = rows
    .filter((r) => r.fails > 0)
    .sort((a, b) => b.fails - a.fails || a.clearRate - b.clearRate || ord(a) - ord(b))
    .slice(0, top);
  const perLevel = rows.filter((r) => r.index >= 0 && r.attempts > 0).sort((a, b) => a.index - b.index);
  return {
    attempts,
    wins,
    fails,
    quits: sum('quits'),
    near,
    nearRate: fails ? Math.min(1, near / fails) : 0,
    winRate: attempts ? Math.min(1, wins / attempts) : 0,
    playTime,
    topFailed,
    perLevel,
  };
}

// ------------------------------------------------------------------ reset between testers
export const GAME_PREFIX = 'binh-tinh-nao/';

/**
 * Remove every key of the game (progress, excuses, titles, locker, hall, metrics, daily, challenge…,
 * also the ".corrupt" backups). Other sites' / apps' keys on the same origin are left alone.
 * Returns how many keys were removed; never throws (blocked storage → 0).
 */
export function resetTestData(given?: Pick<Storage, 'length' | 'key' | 'removeItem'> | null): number {
  try {
    // even READING window.localStorage throws (SecurityError) when site data is blocked: keep it inside the try
    const storage = given === undefined ? globalThis.localStorage : given;
    if (!storage) return 0;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(GAME_PREFIX)) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
    return keys.length;
  } catch {
    return 0;
  }
}
