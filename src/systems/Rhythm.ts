/**
 * "Nhịp Mở Khóa & Bất Ngờ": every 2–3 levels (on the FIRST clear only), something new happens
 * between two levels, so the player always wonders "what's next?":
 *
 *   after  2  🔮 teaser     a special line from the kid about the next level
 *   after  4  🔄 bonus #1   "Upside Down: TOUCH IT!" (the game's rule, reversed)
 *   after  6  🎁 gift #1    a surprise accessory from the kid
 *   after  9  🔄 bonus #2   "Upside Down: PANIC!"
 *   after 11  🔮 teaser
 *   after 13  🎁 gift #2    a surprise fail reaction
 *   after 15  🔄 bonus #3   "Upside Down: LOSE!"
 *   after 17  🏁 finale     a closing line that points to the daily challenge
 *
 * Every 2–3 levels, never two of the same kind in a row. Each beat fires at most once
 * (players who already cleared those levels simply don't get them retroactively).
 *
 * Storage `binh-tinh-nao/rhythm/v1`: { version: 1, seen: [2, 4, 6] }  (levels whose beat already played)
 */
import { SafeStorage, isObj } from '../core/SafeStorage';

export type BeatKind = 'teaser' | 'bonus' | 'gift' | 'finale';
export interface Beat {
  /** level number (1-based) whose first clear triggers the beat */
  after: number;
  kind: BeatKind;
  /** bonus: index into BONUS_LEVELS */
  bonus?: number;
}

export const BEATS: Beat[] = [
  { after: 2, kind: 'teaser' },
  { after: 4, kind: 'bonus', bonus: 0 },
  { after: 6, kind: 'gift' },
  { after: 9, kind: 'bonus', bonus: 1 },
  { after: 11, kind: 'teaser' },
  { after: 13, kind: 'gift' },
  { after: 15, kind: 'bonus', bonus: 2 },
  { after: 17, kind: 'teaser' },
  // sample pack (18–27): a teaser every 3 levels, the finale on the real last level
  { after: 20, kind: 'teaser' },
  { after: 23, kind: 'teaser' },
  { after: 26, kind: 'teaser' },
  { after: 27, kind: 'teaser' },
  // pack part 2 (28–37): a teaser every 3 levels, the finale on the real last level
  { after: 30, kind: 'teaser' },
  { after: 33, kind: 'teaser' },
  { after: 36, kind: 'teaser' },
  { after: 37, kind: 'teaser' },
  // the first boss: a teaser for the two final levels
  { after: 38, kind: 'teaser' },
  // the grand finale is the real last level
  { after: 40, kind: 'finale' },
];

const KEY = 'binh-tinh-nao/rhythm/v1';

export class Rhythm {
  private seen: Set<number>;

  constructor() {
    const raw = SafeStorage.read<unknown>(KEY);
    const list = isObj(raw) && Array.isArray(raw.seen) ? raw.seen : [];
    this.seen = new Set(list.filter((n): n is number => typeof n === 'number' && Number.isInteger(n)).slice(0, 100));
  }

  /** The beat to play after a first clear of level `levelNo` (1-based), marking it as seen. */
  take(levelNo: number): Beat | null {
    const b = BEATS.find((x) => x.after === levelNo);
    if (!b || this.seen.has(levelNo)) return null;
    this.seen.add(levelNo);
    SafeStorage.write(KEY, { version: 1, seen: [...this.seen] });
    return b;
  }
}
