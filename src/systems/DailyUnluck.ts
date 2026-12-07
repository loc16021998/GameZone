/**
 * Daily Unluck Summary: "Độ nhọ hôm nay" (pure, unit-tested in tests/daily-challenge.test.ts).
 *
 * One bucket per calendar day (`dayKey`), counting EVERY attempt of that day (regular levels, the daily
 * challenge, friend challenges; not the warm-up):
 *   attempts / wins / fails / near misses / traps (fell for a fake / decoy button)
 *   worst  = the most painful excuse heard that day (highest pain score)
 *   daily  = the daily challenge of that day only (attempts, fails, near, cleared, tries until the
 *            first clear, best time)
 * A new day = a new, empty bucket; old days stay separate (the last KEEP_DAYS are kept).
 * The "độ nhọ" rank of the day comes from that day's fails.
 */
import { fmt } from '../i18n';
import type { UiStrings } from '../i18n/ui';
import { isDateKey } from './DailyChallenge';
import type { SharePayload } from './LevelSummary';

export interface DayDaily {
  attempts: number;
  fails: number;
  near: number;
  cleared: boolean;
  /** attempts it took to clear the first time (0 = not cleared) */
  attemptsToClear: number;
  /** seconds, 0 = none */
  bestTime: number;
}

export interface DaySummary {
  dayKey: string;
  attempts: number;
  wins: number;
  fails: number;
  near: number;
  /** losses caused by a fake / decoy / trap button */
  traps: number;
  /** loss reason tag → count (the "favourite" trap of the day) */
  tags: Record<string, number>;
  /** the most painful excuse of the day (ExcuseDex id + pain score) */
  worst: { ex: string; score: number } | null;
  daily: DayDaily;
}

export const KEEP_DAYS = 14;
const MAX_TAGS = 24;

export const emptyDay = (dayKey: string): DaySummary => ({
  dayKey,
  attempts: 0,
  wins: 0,
  fails: 0,
  near: 0,
  traps: 0,
  tags: {},
  worst: null,
  daily: { attempts: 0, fails: 0, near: 0, cleared: false, attemptsToClear: 0, bestTime: 0 },
});

const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const pos = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Read a saved day defensively (damaged numbers → 0, impossible counts clamped). */
export function sanitizeDay(raw: unknown, dayKey: string): DaySummary {
  const r = obj(raw);
  const d = emptyDay(dayKey);
  d.wins = int(r.wins);
  d.fails = int(r.fails);
  d.attempts = Math.max(int(r.attempts), d.wins + d.fails);
  d.near = Math.min(int(r.near), d.fails);
  d.traps = Math.min(int(r.traps), d.fails);
  for (const [k, v] of Object.entries(obj(r.tags)).slice(0, MAX_TAGS)) if (int(v)) d.tags[k.slice(0, 40)] = int(v);
  const w = obj(r.worst);
  if (typeof w.ex === 'string' && w.ex) d.worst = { ex: w.ex.slice(0, 32), score: pos(w.score) };
  const dd = obj(r.daily);
  d.daily.fails = int(dd.fails);
  d.daily.cleared = dd.cleared === true;
  d.daily.attempts = Math.max(int(dd.attempts), d.daily.fails + (d.daily.cleared ? 1 : 0));
  d.daily.near = Math.min(int(dd.near), d.daily.fails);
  d.daily.attemptsToClear = d.daily.cleared ? Math.min(Math.max(1, int(dd.attemptsToClear)), d.daily.attempts) : 0;
  d.daily.bestTime = d.daily.cleared ? pos(dd.bestTime) : 0;
  return d;
}

export interface PlayRecord {
  won: boolean;
  near?: boolean;
  /** fell for a trap (fake / decoy button) */
  trap?: boolean;
  /** the loss reason tag */
  tag?: string;
}

/** Count one finished attempt (any mode) in its day. Mutates and returns `d`. */
export function addPlay(d: DaySummary, r: PlayRecord): DaySummary {
  d.attempts++;
  if (r.won) d.wins++;
  else {
    d.fails++;
    if (r.near) d.near++;
    if (r.trap) d.traps++;
    if (r.tag) {
      const tag = r.tag.slice(0, 40);
      if (d.tags[tag] || Object.keys(d.tags).length < MAX_TAGS) d.tags[tag] = (d.tags[tag] ?? 0) + 1;
    }
  }
  return d;
}

/** Count one attempt of the DAILY CHALLENGE. Returns whether it was the first clear of that day. */
export function addDailyPlay(d: DaySummary, r: { won: boolean; near?: boolean; time?: number }): { firstClear: boolean } {
  const x = d.daily;
  x.attempts++;
  if (!r.won) {
    x.fails++;
    if (r.near) x.near++;
    return { firstClear: false };
  }
  const t = pos(r.time);
  if (t) x.bestTime = x.bestTime ? Math.min(x.bestTime, t) : t;
  if (x.cleared) return { firstClear: false };
  x.cleared = true;
  x.attemptsToClear = x.attempts;
  return { firstClear: true };
}

/** Keep the excuse if it hurts more than the day's current worst. */
export function addExcuse(d: DaySummary, ex: string, score: number): boolean {
  const s = pos(score);
  if (!ex || (d.worst && d.worst.score >= s)) return false;
  d.worst = { ex: ex.slice(0, 32), score: s };
  return true;
}

/** Keep the newest `keep` valid days (by date key). */
export function pruneDays(days: Record<string, DaySummary>, keep = KEEP_DAYS): Record<string, DaySummary> {
  const keys = Object.keys(days).filter(isDateKey).sort().slice(-keep);
  return Object.fromEntries(keys.map((k) => [k, days[k]]));
}

// ------------------------------------------------------------------ the "độ nhọ" rank of the day
/** fails needed for rank 2…6 (rank 0 = not played yet, 1 = played, no loss) */
export const UNLUCK_AT = [1, 3, 6, 10, 20] as const;
export type UnluckRank = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function unluckRank(d: Pick<DaySummary, 'attempts' | 'fails'>): UnluckRank {
  if (!d.attempts) return 0;
  let r = 1;
  UNLUCK_AT.forEach((at, i) => {
    if (d.fails >= at) r = i + 2;
  });
  return r as UnluckRank;
}

/** near misses / fails, 0…1 */
export const nearRate = (d: Pick<DaySummary, 'fails' | 'near'>) => (d.fails ? Math.min(1, d.near / d.fails) : 0);

/** The most frequent loss reason of the day (ties: alphabetical, so it is stable). */
export function topTag(d: DaySummary): { tag: string; n: number } | null {
  const e = Object.entries(d.tags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return e ? { tag: e[0], n: e[1] } : null;
}

export interface DayShareInput {
  day: DaySummary;
  /** "01/12" or "12/01" */
  dateLabel: string;
  /** the link that opens today's challenge (challenge-codec.dailyUrl) */
  link?: string;
  streak: number;
  /** the worst excuse in the player's language, if any */
  excuse: string | null;
}

/** Text for the quick share button of the daily summary. */
export function buildDaySharePayload(i: DayShareInput, u: UiStrings): SharePayload {
  const d = i.day;
  const lines = [
    `🧘 ${u.gameTitle}`,
    fmt(u.duShareHead, { d: i.dateLabel, r: u.unluckRanks[unluckRank(d)] }),
    fmt(u.duShareStats, { a: d.attempts, f: d.fails, n: d.near, t: d.traps }),
    d.daily.cleared ? fmt(u.duShareDaily, { a: d.daily.attemptsToClear }) : null,
    i.streak > 0 ? fmt(u.dailyStreak, { n: i.streak }) : null,
    i.excuse ? `😤 “${i.excuse.length > 110 ? `${i.excuse.slice(0, 109)}…` : i.excuse}”` : null,
    i.link ? fmt(u.duShareLink, { link: i.link }) : null,
    u.hashtag,
  ];
  return { title: u.gameTitle, text: lines.filter((l): l is string => !!l).join('\n') };
}
