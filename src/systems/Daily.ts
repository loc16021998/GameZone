/**
 * Daily Troll Challenge: the store the game uses (localStorage `binh-tinh-nao/daily/v1`).
 *
 *   DailyChallenge.ts   which challenge a date gets (level + troll rule), date-key arithmetic
 *   DailyStreak.ts      the streak rules (consecutive completed days, replays, missed days, clock jumps)
 *   DailyUnluck.ts      the "độ nhọ hôm nay" summary of each day
 *
 * DailyStore glues them to storage. Every method takes the date key explicitly, so the caller decides
 * which day an event belongs to (the daily challenge started at 23:59 still belongs to its own day).
 * Daily challenges never use mercy (the kid doesn't feel sorry for you on challenge day).
 *
 * Saved shape (version 2; version-1 saves are migrated on load):
 *   { version: 2, streak: StreakState, days: { "YYYY-MM-DD": DaySummary } }   (last 14 days)
 */
import { isObj, SafeStorage } from '../core/SafeStorage';
import { dateKeyOf, generateDailyChallenge, isDateKey, todayKey, type DailyPlan } from './DailyChallenge';
import { completeStreak, freshStreak, sanitizeStreak, streakView, type StreakEvent, type StreakState, type StreakView } from './DailyStreak';
import { addDailyPlay, addExcuse, addPlay, emptyDay, pruneDays, sanitizeDay, type DaySummary, type PlayRecord } from './DailyUnluck';

export { MUTATORS, MUTATOR_FX, msToTomorrow, type DailyPlan, type Mutator } from './DailyChallenge';

/** Streak milestones → badge index (names in i18n `dailyBadges`). */
export const BADGE_AT = [1, 3, 7, 14, 30] as const;

/** Kept name: the local calendar day of a moment. */
export const localDate = dateKeyOf;

/** Today's date key (`?date=YYYY-MM-DD` overrides it for testing). */
export const today = (): string => todayKey();

/** Kept name: the challenge of a date. */
export const planFor = (date: string, levelCount: number): DailyPlan => generateDailyChallenge(date, levelCount);

export interface DailyStatus extends StreakView {
  /** kept names for the UI: shown streak, today's daily-challenge losses, cleared today, best time */
  streak: number;
  bao: number;
  cleared: boolean;
  bestTime: number;
  totalCleared: number;
  day: DaySummary;
}

interface DailyData {
  version: 2;
  streak: StreakState;
  days: Record<string, DaySummary>;
}

const KEY = 'binh-tinh-nao/daily/v1';

/** v1 → v2: the streak fields + the single "today" block become a streak state + one day bucket. */
function migrate(raw: Record<string, unknown>): DailyData {
  const streak = sanitizeStreak({ currentStreak: raw.streak, bestStreak: raw.bestStreak, lastCompletedDateKey: raw.lastCleared, totalCompleted: raw.totalCleared });
  const days: Record<string, DaySummary> = {};
  if (isDateKey(raw.day)) {
    const bao = typeof raw.bao === 'number' && Number.isFinite(raw.bao) && raw.bao > 0 ? Math.floor(raw.bao) : 0;
    const cleared = raw.cleared === true;
    days[raw.day] = sanitizeDay(
      {
        attempts: bao + (cleared ? 1 : 0),
        wins: cleared ? 1 : 0,
        fails: bao,
        daily: { attempts: bao + (cleared ? 1 : 0), fails: bao, cleared, attemptsToClear: bao + 1, bestTime: raw.bestTime },
      },
      raw.day,
    );
  }
  return { version: 2, streak, days };
}

function load(): DailyData {
  const raw = SafeStorage.read<unknown>(KEY);
  if (!isObj(raw)) return { version: 2, streak: freshStreak(), days: {} };
  if (raw.version !== 2) return migrate(raw);
  const days: Record<string, DaySummary> = {};
  if (isObj(raw.days)) for (const [k, v] of Object.entries(raw.days)) if (isDateKey(k)) days[k] = sanitizeDay(v, k);
  return { version: 2, streak: sanitizeStreak(raw.streak), days: pruneDays(days) };
}

export class DailyStore {
  private data: DailyData = load();

  /** the day's bucket (created on demand, not saved until something is recorded) */
  private bucket(date: string): DaySummary {
    return (this.data.days[date] ??= emptyDay(date));
  }

  /** A copy of the day's unluck summary (empty when nothing happened that day). */
  day(date: string): DaySummary {
    const d = this.data.days[date];
    return d ? structuredCloneDay(d) : emptyDay(date);
  }

  get bestStreak(): number {
    return this.data.streak.bestStreak;
  }

  get streakState(): StreakState {
    return { ...this.data.streak };
  }

  status(date: string): DailyStatus {
    const v = streakView(this.data.streak, date);
    const day = this.day(date);
    return {
      ...v,
      streak: v.currentStreak,
      bao: day.daily.fails,
      cleared: day.daily.cleared,
      bestTime: day.daily.bestTime,
      totalCleared: this.data.streak.totalCompleted,
      day,
    };
  }

  /** Any finished attempt (all modes but the warm-up) → the day's unluck summary. */
  recordPlay(date: string, r: PlayRecord) {
    if (!isDateKey(date)) return;
    addPlay(this.bucket(date), r);
    this.save();
  }

  /** The most painful excuse of the day (kept only if it hurts more). */
  recordExcuse(date: string, ex: string, score: number) {
    if (!isDateKey(date)) return;
    if (addExcuse(this.bucket(date), ex, score)) this.save();
  }

  /** A lost daily-challenge attempt. Returns the day's daily-challenge losses ("báo" count). */
  recordFail(date: string, near = false): number {
    if (!isDateKey(date)) return 0;
    const d = this.bucket(date);
    addDailyPlay(d, { won: false, near });
    this.save();
    return d.daily.fails;
  }

  /** A cleared daily-challenge attempt: completes the day (once) and moves the streak. */
  recordWin(date: string, time: number): { streak: number; firstToday: boolean; newBadge: number | null; event: StreakEvent | null } {
    if (!isDateKey(date)) return { streak: 0, firstToday: false, newBadge: null, event: null };
    const { firstClear } = addDailyPlay(this.bucket(date), { won: true, time });
    let newBadge: number | null = null;
    let event: StreakEvent | null = null;
    if (firstClear) {
      const prevBest = this.data.streak.bestStreak;
      const r = completeStreak(this.data.streak, date);
      this.data.streak = r.state;
      event = r.event;
      const i = BADGE_AT.indexOf(r.state.currentStreak as (typeof BADGE_AT)[number]);
      // a badge is "new" only the first time that streak length is ever reached
      if (i >= 0 && (event === 'first' || event === 'continued' || event === 'restarted') && r.state.currentStreak > prevBest) newBadge = i;
    }
    this.save();
    return { streak: streakView(this.data.streak, date).currentStreak, firstToday: firstClear, newBadge, event };
  }

  /** Highest badge earned by the best streak (−1 = none). */
  badge(): number {
    let b = -1;
    BADGE_AT.forEach((at, i) => {
      if (this.data.streak.bestStreak >= at) b = i;
    });
    return b;
  }

  private save() {
    this.data.days = pruneDays(this.data.days);
    SafeStorage.write(KEY, this.data);
  }
}

function structuredCloneDay(d: DaySummary): DaySummary {
  return { ...d, tags: { ...d.tags }, worst: d.worst ? { ...d.worst } : null, daily: { ...d.daily } };
}
