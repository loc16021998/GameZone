/**
 * "Phòng Trưng Bày Cú Lừa" (Troll Hall of Fame): the player's most painful / ridiculous losses,
 * one record per category, kept forever so they can admire their own bad luck.
 *
 * Storage  `binh-tinh-nao/hall/v1`
 * {
 *   version: 1,
 *   records: {
 *     "lastSecond": { value: 0.08, levelId: "03-pho-delivery", at: 1764300000000, ex: "k3x9…", mode: "normal" },
 *     "fooled":     { value: 9,    levelId: "12-dont-touch",   at: …,             ex: "…",     mode: "normal" },
 *     …                                    // categories without a record yet are simply absent
 *   },
 *   fooledBy: { "12-dont-touch": 9, "11-alarm-clock": 2 }   // running count per level for the "fooled" record
 * }
 * `ex` is an ExcuseDex id (the excuse the kid gave at that moment), resolved to text when displayed.
 */
import { isObj, numMap, SafeStorage, unsafeKey } from '../core/SafeStorage';

export type HallCat = 'lastSecond' | 'closest' | 'fastest' | 'fooled' | 'tapStorm' | 'streak' | 'rage' | 'stubborn';

interface CatDef {
  icon: string;
  better: 'min' | 'max';
  /** a loss must be at least this remarkable to enter the hall */
  qualify: (v: number) => boolean;
}

export const HALL: Record<HallCat, CatDef> = {
  lastSecond: { icon: '⏱️', better: 'min', qualify: (v) => v <= 1 },
  closest: { icon: '🤏', better: 'max', qualify: (v) => v >= 0.8 },
  fastest: { icon: '🏎️', better: 'min', qualify: (v) => v <= 1 },
  fooled: { icon: '🎭', better: 'max', qualify: (v) => v >= 2 },
  tapStorm: { icon: '👆', better: 'max', qualify: (v) => v >= 10 },
  streak: { icon: '📉', better: 'max', qualify: (v) => v >= 3 },
  rage: { icon: '😤', better: 'min', qualify: (v) => v < 600 },
  stubborn: { icon: '🐂', better: 'max', qualify: (v) => v >= 5 },
};
export const HALL_CATS = Object.keys(HALL) as HallCat[];

/** Loss tags that mean "fell for a fake / decoy / misdirection". */
export const FOOLED_TAG = /^(trick|misdirect|patience|mixed\.fake|tug\.fake|hook\.(early|bait)|door\.push|ad\.grow|boss\.double|elevator\.(81|close)|battery\.ok|photo\.flash|text\.autocorrect|final\.cancel|bell\.fake|pay\.cancel|alarm\.snooze|food\.late|gauntlet\.p1\.wrongway|gauntlet\.p2\.(plus|agree)|gauntlet\.p4\.cancel|paradox\.quit|finale\.(yes|no|error)|wake\.snooze|lift\.bonk|order\.(panic|overpay)|wink\.bait|steady\.bait|think\.bait|guard\.p2\.bait|magic\.(p1\.label|p2\.fake|p3\.fakewin)|cart\.cancel|light\.fake|otp\.(spam|paste)|typing\.fake|change\.fake|puddle\.hidden|ticket\.wrongdesk|route\.sign|noodle\.fake|snack\.disguise|bus\.eighty|plug\.dead|wifi\.free|upload\.fake)/;

export interface HallRecord {
  value: number;
  levelId: string;
  at: number;
  ex?: string;
  mode: 'normal' | 'daily' | 'challenge';
}

export interface HallData {
  version: 1;
  records: Partial<Record<HallCat, HallRecord>>;
  fooledBy: Record<string, number>;
}

const KEY = 'binh-tinh-nao/hall/v1';

export function sanitizeHall(raw: unknown): HallData {
  const d: HallData = { version: 1, records: {}, fooledBy: {} };
  if (!isObj(raw)) return d;
  if (isObj(raw.records)) {
    for (const cat of HALL_CATS) {
      const r = raw.records[cat];
      if (!isObj(r)) continue;
      const { value, levelId, at, ex, mode } = r;
      if (typeof value !== 'number' || !Number.isFinite(value) || typeof levelId !== 'string' || unsafeKey(levelId)) continue;
      d.records[cat] = {
        value,
        levelId: levelId.slice(0, 40),
        at: typeof at === 'number' && Number.isFinite(at) ? at : 0,
        ex: typeof ex === 'string' ? ex.slice(0, 40) : undefined,
        mode: mode === 'daily' || mode === 'challenge' ? mode : 'normal',
      };
    }
  }
  d.fooledBy = numMap(raw.fooledBy, 0, 1e6, true);
  return d;
}

export interface FailFacts {
  levelId: string;
  mode: HallRecord['mode'];
  tag: string;
  /** seconds into the attempt */
  elapsed: number;
  /** seconds left on the clock (Infinity when the loss was a timeout) */
  remaining: number;
  closeness: number;
  taps: number;
  /** consecutive fails on this level (normal mode), else 0 */
  streak: number;
  ex: string;
}

export class HallOfFame {
  data: HallData = sanitizeHall(SafeStorage.read<unknown>(KEY));

  private save() {
    SafeStorage.write(KEY, this.data);
  }

  /** Try a value for a category. True when it is a new (qualifying) record. */
  private submit(cat: HallCat, value: number, levelId: string, mode: HallRecord['mode'], ex?: string): boolean {
    const def = HALL[cat];
    if (!def.qualify(value)) return false;
    const cur = this.data.records[cat];
    if (cur && (def.better === 'min' ? value >= cur.value : value <= cur.value)) return false;
    this.data.records[cat] = { value, levelId, at: Date.now(), ex, mode };
    return true;
  }

  /** All the records one loss may set. Returns the categories it just broke. */
  recordFail(f: FailFacts): HallCat[] {
    const out: HallCat[] = [];
    const add = (cat: HallCat, v: number) => this.submit(cat, v, f.levelId, f.mode, f.ex) && out.push(cat);
    if (Number.isFinite(f.remaining)) add('lastSecond', Math.round(f.remaining * 100) / 100);
    add('closest', Math.round(f.closeness * 100) / 100);
    // a loss on the very first frame (0.00 s) is the ultimate record: shown as 0.01 s
    add('fastest', Math.max(0.01, Math.round(f.elapsed * 100) / 100));
    if (FOOLED_TAG.test(f.tag)) {
      const n = (this.data.fooledBy[f.levelId] ?? 0) + 1;
      this.data.fooledBy[f.levelId] = n;
      add('fooled', n);
    }
    add('tapStorm', f.taps);
    if (f.streak) add('streak', f.streak);
    this.save();
    return out;
  }

  /** Retry pressed `ms` after the excuse card appeared. */
  recordRage(ms: number, levelId: string, mode: HallRecord['mode']): boolean {
    const hit = this.submit('rage', Math.round(ms), levelId, mode);
    if (hit) this.save();
    return hit;
  }

  /** First clear of a level after `fails` fails on it. */
  recordStubborn(fails: number, levelId: string): boolean {
    const hit = this.submit('stubborn', fails, levelId, 'normal');
    if (hit) this.save();
    return hit;
  }

  get count() {
    return Object.keys(this.data.records).length;
  }
}
