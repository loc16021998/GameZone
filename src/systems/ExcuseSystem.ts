import type { Excuse } from '../data/excuses';
import { MULTI_PHASE_BOSS_LEVELS, RECENT, selectExcuse, tierFor, type LevelHint } from './ExcuseSelector';

export { tierFor };

/**
 * The excuse picker the game uses after every loss: a thin stateful wrapper around selectExcuse
 * (systems/ExcuseSelector.ts — context matching, level lines + the shared bank, no repeats).
 */
export class ExcuseSystem {
  private recent: Excuse[] = [];
  /** where the last pick came from (level / bank / generic), for tests and debugging */
  lastSource: 'level' | 'bank' | 'generic' = 'level';

  /**
   * @param seen  optional collection check: unseen excuses are preferred (60%) so the ExcuseDex fills up.
   */
  pick(reasonTag: string, fails: number, near: boolean, seen?: (e: Excuse) => boolean, level?: LevelHint): Excuse {
    const { excuse, source } = selectExcuse({ reasonTag, fails, near, recent: this.recent, seen, level });
    this.lastSource = source;
    this.recent.push(excuse);
    if (this.recent.length > RECENT) this.recent.shift();
    return excuse;
  }
}

/** Fails on a level before its 1st / 2nd / 3rd hint shows (on the fail card). */
export const HINT_AT = [3, 6, 10] as const;
/** The multi-phase bosses: an attempt lasts ~30 s (twice a normal level), so the same wait in TIME means fewer fails. */
export const BOSS_HINT_AT = [2, 4, 7] as const;
export const hintThresholds = (levelId: string): readonly number[] => (MULTI_PHASE_BOSS_LEVELS.has(levelId) ? BOSS_HINT_AT : HINT_AT);

/** Progressive hints: nothing for the first fails, then vaguer → clearer. */
export function hintFor(hints: string[], fails: number, thresholds: readonly number[] = HINT_AT): string | null {
  let idx = -1;
  thresholds.forEach((t, i) => {
    if (fails >= t) idx = i;
  });
  if (idx < 0 || !hints.length) return null;
  return hints[Math.min(idx, hints.length - 1)];
}
