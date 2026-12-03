/**
 * ExcuseDex: the player's collection of excuses they have heard.
 * Stored separately from level progress (own localStorage key) so it can be reset or
 * disabled independently.
 *
 * Two ratings per excuse:
 *   - silliness ("độ lầy")       comes from the excuse itself (tier 1/2/3, near-miss = 2)
 *   - frustration ("độ ức chế")  comes from the WORST moment the player heard it:
 *                                how close they were to winning (near-miss excuses are always 3)
 */
import type { Excuse } from '../data/excuses';
import { ALL_EXCUSES, isBankExcuse } from '../data/excuseBank';
import { isObj, SafeStorage, unsafeKey } from '../core/SafeStorage';

export interface DexEntry {
  /** times heard */
  n: number;
  /** highest closeness when heard (0..1) */
  worst: number;
  /** level id where it was first heard */
  level: string;
  /** timestamp of first time */
  first: number;
}

export type Rating = 1 | 2 | 3;

const KEY = 'binh-tinh-nao/dex/v1';

/**
 * Stable id: the shared bank's own id ("eb07"), else a djb2 hash of the content (independent of array order).
 */
export function excuseId(e: Excuse): string {
  if (isBankExcuse(e)) return e.id;
  const s = `${e.tag}|${e.en}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export class ExcuseDex {
  private seen: Record<string, DexEntry> = {};

  constructor() {
    // sanitize: keep only well-formed entries, drop anything else
    const raw = SafeStorage.read<unknown>(KEY);
    if (isObj(raw)) {
      for (const [id, v] of Object.entries(raw)) {
        if (unsafeKey(id) || !isObj(v) || typeof v.n !== 'number' || !Number.isFinite(v.n) || v.n < 1) continue;
        const worst = typeof v.worst === 'number' && Number.isFinite(v.worst) ? Math.min(1, Math.max(0, v.worst)) : 0;
        this.seen[id] = { n: Math.floor(v.n), worst, level: typeof v.level === 'string' ? v.level : '', first: typeof v.first === 'number' ? v.first : 0 };
      }
    }
  }

  has(e: Excuse) {
    return excuseId(e) in this.seen;
  }

  get(e: Excuse): DexEntry | undefined {
    return this.seen[excuseId(e)];
  }

  /** Record that the player heard this excuse. */
  record(e: Excuse, closeness: number, level: string): { isNew: boolean; entry: DexEntry } {
    const id = excuseId(e);
    const prev = this.seen[id];
    const entry: DexEntry = prev
      ? { ...prev, n: prev.n + 1, worst: Math.max(prev.worst, closeness) }
      : { n: 1, worst: closeness, level, first: Date.now() };
    this.seen[id] = entry;
    this.save();
    return { isNew: !prev, entry };
  }

  get total() {
    return ALL_EXCUSES.length;
  }

  get found() {
    return ALL_EXCUSES.filter((e) => this.has(e)).length;
  }

  /** ids of every excuse heard so far (the unlockedExcuseIds), only ones that still exist */
  get unlockedIds(): string[] {
    return ALL_EXCUSES.filter((e) => this.has(e)).map(excuseId);
  }

  get percent() {
    return Math.round((this.found / this.total) * 100);
  }

  static silliness(e: Excuse): Rating {
    return e.tier === 'close' ? 2 : e.tier;
  }

  static frustration(e: Excuse, entry?: DexEntry): Rating {
    if (e.tier === 'close') return 3;
    const w = entry?.worst ?? 0;
    return w >= 0.85 ? 3 : w >= 0.5 ? 2 : 1;
  }

  reset() {
    this.seen = {};
    this.save();
  }

  private save() {
    SafeStorage.write(KEY, this.seen);
  }
}
