/**
 * Picks a Daily Troll Challenge line (data/dailyLines.ts) for the context, with safe interpolation and no immediate
 * repeat (the same engine as the friend-challenge lines: ChallengeLines.pickLine / LineRotator).
 *   - {streak} / {fails}: whole numbers ≥ 0; a line whose placeholder has NO value is never picked, and nothing is
 *     ever left as "{…}" in the text
 *   - `rng` / `index` make a pick deterministic (tests)
 */
import { DAILY_LINES, type DailyLineBank, type WelcomeTier } from '../data/dailyLines';
import type { Lang } from '../i18n';
import { LineRotator, pickLine, type LineMemory, type PickOptions } from './ChallengeLines';

export type DailyContext = 'welcome' | 'tease' | 'victory';

/** The streak day the player is on: the welcome tier is chosen by it (day 1 / 2–3 / 4–7 / 8+). */
export function welcomeTier(day: number): WelcomeTier {
  const d = Math.max(1, Math.floor(Number.isFinite(day) ? day : 1));
  return d <= 1 ? 'd1' : d <= 3 ? 'd2_3' : d <= 7 ? 'd4_7' : 'd8';
}

/**
 * Today's day number in the streak: the streak already includes today once cleared; before that, today would be
 * streak + 1 (0 + 1 = day 1 when there is no live streak).
 */
export function streakDay(s: { streak: number; cleared: boolean }): number {
  const n = Math.max(0, Math.floor(Number.isFinite(s.streak) ? s.streak : 0));
  return s.cleared ? Math.max(1, n) : n + 1;
}

/** 0 or missing → no value (lines needing it are skipped); else a whole number ≥ 1 */
const count = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) || n < 1 ? null : Math.floor(n));

export interface DailyLineVars {
  streak?: number | null;
  fails?: number | null;
}

export class DailyChallengeLines {
  constructor(
    private o: { lang: () => Lang; memory?: LineMemory | null; bank?: Record<Lang, DailyLineBank> } = { lang: () => 'vi' },
  ) {
    if (this.o.memory === undefined) this.o.memory = new LineRotator();
  }

  private bank() {
    return (this.o.bank ?? DAILY_LINES)[this.o.lang()];
  }

  /** Card opened: the line of the day's streak tier, {streak} = the day the player is on. */
  welcome(day: number, opts: Pick<PickOptions, 'rng' | 'index'> = {}): string {
    const tier = welcomeTier(day);
    return this.pick(this.bank().welcome[tier], { streak: count(day) }, `daily.welcome.${tier}`, opts);
  }

  /** A lost daily attempt: {fails} = today's daily losses, {streak} = the live streak (lines needing 0 are skipped). */
  tease(v: DailyLineVars, opts: Pick<PickOptions, 'rng' | 'index'> = {}): string {
    return this.pick(this.bank().tease, { streak: count(v.streak), fails: count(v.fails) }, 'daily.tease', opts);
  }

  /** The daily cleared: {streak} = the streak including today, {fails} = losses before the clear. */
  victory(v: DailyLineVars, opts: Pick<PickOptions, 'rng' | 'index'> = {}): string {
    return this.pick(this.bank().victory, { streak: count(v.streak), fails: count(v.fails) }, 'daily.victory', opts);
  }

  private pick(pool: readonly string[], vars: { streak?: number | null; fails?: number | null }, key: string, opts: Pick<PickOptions, 'rng' | 'index'>) {
    return pickLine(pool, vars, { ...opts, memory: this.o.memory ?? null, poolKey: key }).text;
  }
}
