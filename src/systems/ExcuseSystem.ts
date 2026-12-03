import type { Excuse } from '../data/excuses';
import { RECENT, selectExcuse, tierFor, type LevelHint } from './ExcuseSelector';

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

/** Progressive hints: nothing for the first fails, then vaguer → clearer. */
export function hintFor(hints: string[], fails: number): string | null {
  const thresholds = [3, 6, 10];
  let idx = -1;
  thresholds.forEach((t, i) => {
    if (fails >= t) idx = i;
  });
  if (idx < 0 || !hints.length) return null;
  return hints[Math.min(idx, hints.length - 1)];
}
