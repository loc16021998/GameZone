/**
 * DailyStreakTracker (pure, unit-tested in tests/daily-challenge.test.ts).
 *
 * The streak counts CONSECUTIVE calendar days on which the daily challenge was COMPLETED (cleared).
 *
 *   completing on…                         → currentStreak
 *   the first time ever                    → 1                       ('first')
 *   the same day again (replays)           → unchanged               ('same_day')
 *   the day after the last completion      → +1                      ('continued')
 *   after missing ≥ 1 day                  → 1 (starts over)         ('restarted')
 *   a day BEFORE the last completion       → unchanged               ('past_day')
 *     (clock set back, flew west, played yesterday's challenge after midnight…)
 *
 * Shown streak (`streakView`): the saved streak while it is still alive (last completion = today or
 * yesterday), 0 once a whole day was missed. Viewing NEVER changes the saved state, so a clock that
 * jumps back and forth cannot wipe a streak; and since only the day after the last completion adds 1,
 * no clock trick can add more than +1 per real completion. bestStreak never decreases.
 */
import { daysBetween, isDateKey } from './DailyChallenge';

export interface StreakState {
  currentStreak: number;
  bestStreak: number;
  /** '' = never completed */
  lastCompletedDateKey: string;
  totalCompleted: number;
}

export type StreakEvent = 'first' | 'continued' | 'restarted' | 'same_day' | 'past_day';

export interface StreakView {
  /** the streak to show today (0 when it broke) */
  currentStreak: number;
  bestStreak: number;
  completedToday: boolean;
  /** completing today would make it `currentStreak + 1` (false = it starts over at 1) */
  alive: boolean;
  /** there was a streak, but at least one day was missed */
  broken: boolean;
  /** whole days missed since the last completion (0 when alive) */
  missedDays: number;
  lastCompletedDateKey: string;
}

export const freshStreak = (): StreakState => ({ currentStreak: 0, bestStreak: 0, lastCompletedDateKey: '', totalCompleted: 0 });

const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Read a saved state defensively (missing / damaged fields → defaults; best ≥ current). */
export function sanitizeStreak(raw: unknown): StreakState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const last = isDateKey(r.lastCompletedDateKey) ? r.lastCompletedDateKey : '';
  const currentStreak = last ? int(r.currentStreak) : 0;
  return {
    currentStreak,
    bestStreak: Math.max(int(r.bestStreak), currentStreak),
    lastCompletedDateKey: last,
    totalCompleted: Math.max(int(r.totalCompleted), currentStreak),
  };
}

export function streakView(s: StreakState, today: string): StreakView {
  const last = s.lastCompletedDateKey;
  const gap = last ? daysBetween(last, today) : Infinity;
  // gap < 0: the last completion is "in the future" (clock set back): keep the streak, never punish
  const alive = gap <= 1;
  const broken = !alive && s.currentStreak > 0;
  return {
    currentStreak: alive ? s.currentStreak : 0,
    bestStreak: s.bestStreak,
    completedToday: gap === 0,
    alive: alive && s.currentStreak > 0,
    broken,
    missedDays: broken && Number.isFinite(gap) ? gap - 1 : 0,
    lastCompletedDateKey: last,
  };
}

/** Record a completion on `date`. Returns the new state (the input is not modified). */
export function completeStreak(s: StreakState, date: string): { state: StreakState; event: StreakEvent } {
  const last = s.lastCompletedDateKey;
  let event: StreakEvent;
  let current = s.currentStreak;
  if (!last) {
    event = 'first';
    current = 1;
  } else {
    const gap = daysBetween(last, date);
    if (gap === 0) event = 'same_day';
    else if (gap < 0) event = 'past_day';
    else if (gap === 1) {
      event = 'continued';
      current = s.currentStreak + 1;
    } else {
      event = 'restarted';
      current = 1;
    }
  }
  if (event === 'same_day' || event === 'past_day') return { state: { ...s }, event };
  return {
    state: { currentStreak: current, bestStreak: Math.max(s.bestStreak, current), lastCompletedDateKey: date, totalCompleted: s.totalCompleted + 1 },
    event,
  };
}

export const DailyStreakTracker = { fresh: freshStreak, sanitize: sanitizeStreak, view: streakView, complete: completeStreak };
