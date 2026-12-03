/**
 * DailyChallengeGenerator: "Thử Thách Hôm Nay" (pure, unit-tested in tests/daily-challenge.test.ts).
 *
 * Every LOCAL calendar day (a "date key" YYYY-MM-DD) gets ONE challenge, identical on every device:
 *   seed  = the date key (or an explicit seed, for tests / special events)
 *   level = hash(seed) over the regular levels (even locked ones: a free teaser);
 *           never the same level two days in a row
 *   rule  = one "troll rule of the day" (an engine-level mutator: mirror / fast / short / dim)
 *
 * Date keys are compared with pure calendar arithmetic (Date.UTC on the key's numbers): no time zone,
 * no daylight-saving hour can shift a key. Only `dateKeyOf()` reads the device's local clock.
 */

export type Mutator = 'mirror' | 'fast' | 'short' | 'dim';
export const MUTATORS: readonly Mutator[] = ['mirror', 'fast', 'short', 'dim'];

/** Engine-level effect of each mutator (applied by Game, no level code involved). */
export const MUTATOR_FX: Readonly<Record<Mutator, { speed: number; time: number; mirror: boolean; dim: boolean }>> = {
  mirror: { speed: 1, time: 1, mirror: true, dim: false },
  fast: { speed: 1.25, time: 1, mirror: false, dim: false },
  short: { speed: 1, time: 0.8, mirror: false, dim: false },
  dim: { speed: 1, time: 1, mirror: false, dim: true },
};

// ------------------------------------------------------------------ date keys
const DAY_MS = 86_400_000;
const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date in the YYYY-MM-DD form (2026-02-30 → false). */
export function isDateKey(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = KEY_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** The LOCAL calendar day of a moment (the only function that depends on the device's time zone). */
export function dateKeyOf(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const utc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** key + n calendar days (month / year / leap-year safe, time-zone free). */
export function addDays(key: string, n: number): string {
  const t = new Date(utc(key) + n * DAY_MS);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}

/** Whole calendar days from `a` to `b` (b − a): 1 = b is the day after a, negative = b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / DAY_MS);
}

/**
 * Today's key. Dev/testing: `?date=2026-12-01` pretends today is that date (ignored when invalid).
 * `now` / `search` are injectable for tests.
 */
export function todayKey(now: Date = new Date(), search: string = typeof location !== 'undefined' ? location.search : ''): string {
  try {
    const q = new URLSearchParams(search).get('date');
    if (isDateKey(q)) return q;
  } catch {
    /* ignore */
  }
  return dateKeyOf(now);
}

/** ms until the next local midnight (when the next challenge unlocks). */
export function msToTomorrow(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, next.getTime() - now.getTime());
}

// ------------------------------------------------------------------ generator
/** FNV-1a: stable across browsers / devices. */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DailyChallenge {
  /** the day this challenge belongs to */
  date: string;
  /** what the hashes were computed from (= date unless an explicit seed was given) */
  seed: string;
  /** short id shown on the card and in shares: "D-20261201" */
  code: string;
  levelIndex: number;
  mutator: Mutator;
  fx: { speed: number; time: number; mirror: boolean; dim: boolean };
}

/** Kept name: older code calls the challenge a "plan". */
export type DailyPlan = DailyChallenge;

export interface GenerateOptions {
  /** explicit seed (tests, special events); default: the date key itself */
  seed?: string | number;
}

/**
 * The challenge of a date. Same date (or seed) → same challenge, on every device, all day long.
 * Without an explicit seed, two consecutive days never get the same level.
 */
export function generateDailyChallenge(date: string, levelCount: number, opts: GenerateOptions = {}): DailyChallenge {
  if (!isDateKey(date)) throw new RangeError(`bad date key: ${date}`);
  const count = Math.max(1, Math.floor(levelCount) || 1);
  const seed = opts.seed !== undefined ? String(opts.seed) : date;
  const pick = (s: string) => hash(`btn-daily|${s}`) % count;
  let levelIndex = pick(seed);
  if (opts.seed === undefined && count > 1 && levelIndex === pick(addDays(date, -1))) levelIndex = (levelIndex + 1) % count;
  const mutator = MUTATORS[hash(`btn-mutator|${seed}`) % MUTATORS.length];
  return { date, seed, code: `D-${date.replace(/-/g, '')}`, levelIndex, mutator, fx: { ...MUTATOR_FX[mutator] } };
}

export const DailyChallengeGenerator = { generate: generateDailyChallenge, todayKey, dateKeyOf, isDateKey, addDays, daysBetween, msToTomorrow };
