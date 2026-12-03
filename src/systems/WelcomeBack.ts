/**
 * WelcomeBackController: "Chào mừng quay lại" (pure, unit-tested in tests/welcome-back.test.ts).
 *
 * WHEN (evaluateWelcome, every time is passed in explicitly: nowMs / lastSeenAt / lastShownAt):
 *   - only a player who already played (onboarded, a previous "last seen" moment exists)
 *   - away ≥ 4 h, OR the calendar day changed and away ≥ 1 h (22:30 → 08:00 counts; 23:59 → 00:01 does not)
 *   - at most once per session, and never twice within 4 h (a reload / app restart right after doesn't repeat it)
 *   - a clock that went backwards (lastSeenAt in the future) or garbage timestamps → no card
 *
 * TIER (by local calendar days between the two moments):
 *   short_break  same day                  "Đi xả hơi đủ chưa hay sợ quá phải chạy trốn tạm?"
 *   multi_day    1–6 days later            "Tưởng bỏ cuộc luôn rồi chứ?" + daily streak teasing
 *   long_away    ≥ 7 days later            "Lâu lắm mới thấy bóng dáng nhà vô địch... suýt thắng!"
 *
 * WHAT TO DO (welcomeAction): today's Daily Troll Challenge if not done yet; else "Gỡ gạc màn đang dở"
 * (the next unfinished level, when it already beat the player), else "Vào chọn màn".
 */
import { isObj, SafeStorage } from '../core/SafeStorage';
import { dateKeyOf, daysBetween } from './DailyChallenge';

export type AwayTier = 'short_break' | 'multi_day' | 'long_away';

const H = 3600e3;
/** away at least this long → welcome */
export const WB_MIN_AWAY_MS = 4 * H;
/** …or a new calendar day after at least this long */
export const WB_NEW_DAY_MIN_MS = 1 * H;
/** never two cards closer than this (reloads, app restarts) */
export const WB_REPEAT_MS = 4 * H;
/** calendar days away from which it is a "long" absence */
export const WB_LONG_DAYS = 7;

export interface WelcomeInput {
  nowMs: number;
  /** the last moment the player was seen (null = first launch ever) */
  lastSeenAt: number | null;
  onboarded: boolean;
  /** already shown in this session */
  shownThisSession: boolean;
  /** the last time a welcome card was shown (any session), 0 = never */
  lastShownAt?: number;
}

export type WelcomeDecision =
  | { show: false; reason: 'first_time' | 'not_onboarded' | 'session' | 'recently_shown' | 'too_short' | 'bad_clock' }
  | { show: true; tier: AwayTier; awayMs: number; days: number };

const valid = (t: unknown): t is number => typeof t === 'number' && Number.isFinite(t) && t > 0;

export function evaluateWelcome(i: WelcomeInput): WelcomeDecision {
  if (!i.onboarded) return { show: false, reason: 'not_onboarded' };
  if (i.lastSeenAt === null || i.lastSeenAt === undefined) return { show: false, reason: 'first_time' };
  if (i.shownThisSession) return { show: false, reason: 'session' };
  if (!valid(i.nowMs) || !valid(i.lastSeenAt) || i.lastSeenAt > i.nowMs) return { show: false, reason: 'bad_clock' };
  const last = i.lastShownAt ?? 0;
  if (valid(last) && last <= i.nowMs && i.nowMs - last < WB_REPEAT_MS) return { show: false, reason: 'recently_shown' };
  const awayMs = i.nowMs - i.lastSeenAt;
  const days = Math.max(0, daysBetween(dateKeyOf(new Date(i.lastSeenAt)), dateKeyOf(new Date(i.nowMs))));
  const enough = awayMs >= WB_MIN_AWAY_MS || (days >= 1 && awayMs >= WB_NEW_DAY_MIN_MS);
  if (!enough) return { show: false, reason: 'too_short' };
  return { show: true, tier: tierFor(days), awayMs, days };
}

export function tierFor(days: number): AwayTier {
  return days <= 0 ? 'short_break' : days < WB_LONG_DAYS ? 'multi_day' : 'long_away';
}

// ------------------------------------------------------------------ the daily challenge connection
export interface DailyView {
  /** today's challenge cleared */
  cleared: boolean;
  /** the shown streak (0 when broken) */
  streak: number;
  /** the streak continues if today is cleared */
  alive: boolean;
  /** a streak existed but a day was missed */
  broken: boolean;
  /** length of the streak that just broke (0 if none) */
  lostStreak: number;
}

/** today's streak situation, used for the teasing line and the summary under the button */
export type StreakMood = 'pending' | 'broken' | 'done' | 'none';

export function streakMood(d: DailyView): StreakMood {
  if (d.cleared) return 'done';
  if (d.alive && d.streak > 0) return 'pending';
  if (d.broken && d.lostStreak > 0) return 'broken';
  return 'none';
}

export interface ResumeView {
  /** the next unfinished (unlocked, not cleared) level, null when everything is cleared */
  index: number | null;
  /** lifetime fails on it (> 0 = it is "unfinished business") */
  fails: number;
}

export type WelcomeAction = { kind: 'daily' } | { kind: 'resume'; index: number } | { kind: 'select' };

export function welcomeAction(d: DailyView, r: ResumeView): WelcomeAction {
  if (!d.cleared) return { kind: 'daily' };
  if (r.index !== null && r.index >= 0 && r.fails > 0) return { kind: 'resume', index: r.index };
  return { kind: 'select' };
}

// ------------------------------------------------------------------ the teasing line
export interface LineBank {
  short_break: readonly string[];
  multi_day: readonly string[];
  long_away: readonly string[];
  /** multi_day / long_away when the absence just broke the streak ({n} = the lost streak) */
  streakBroken: readonly string[];
  /** the streak is alive but today is not done yet ({n}) */
  streakPending: readonly string[];
  /** a line using the active "Báo Thủ" title ({t}) */
  titled: readonly string[];
}

export interface LineContext {
  mood: StreakMood;
  streak: number;
  lostStreak: number;
  /** active title name, null = none */
  title: string | null;
}

/**
 * The kid's line: the streak news first (that is what the player can still act on), else sometimes a
 * jab with their Báo Thủ title, else a line for the length of the absence. `rnd` is injectable for tests.
 */
export function pickWelcomeLine(tier: AwayTier, ctx: LineContext, bank: LineBank, rnd: () => number = Math.random): { group: keyof LineBank; text: string } {
  const pickOf = (group: keyof LineBank) => {
    const list = bank[group];
    const text = list[Math.min(list.length - 1, Math.floor(rnd() * list.length))] ?? '';
    return { group, text: text.replace('{n}', String(group === 'streakBroken' ? ctx.lostStreak : ctx.streak)).replace('{t}', ctx.title ?? '') };
  };
  if (tier !== 'short_break' && ctx.mood === 'broken' && bank.streakBroken.length) return pickOf('streakBroken');
  if (ctx.mood === 'pending' && bank.streakPending.length) return pickOf('streakPending');
  if (ctx.title && bank.titled.length && rnd() < 0.35) return pickOf('titled');
  return pickOf(tier);
}

/** "Vắng mặt 5 giờ" / "3 ngày" (hours below 2 days, then days). */
export function awayParts(awayMs: number): { unit: 'hours' | 'days'; n: number } {
  const hours = Math.max(0, Math.floor(awayMs / H));
  return hours < 48 ? { unit: 'hours', n: hours } : { unit: 'days', n: Math.floor(hours / 24) };
}

// ------------------------------------------------------------------ storage: when was the card last shown

const KEY = 'binh-tinh-nao/welcome/v1';

/** `binh-tinh-nao/welcome/v1` = { lastShownAt }. Damaged / missing → 0 (never shown). */
export class WelcomeStore {
  lastShownAt = 0;

  constructor() {
    const raw = SafeStorage.read<unknown>(KEY);
    if (isObj(raw) && valid(raw.lastShownAt)) this.lastShownAt = raw.lastShownAt;
  }

  markShown(nowMs: number) {
    if (!valid(nowMs)) return;
    this.lastShownAt = nowMs;
    SafeStorage.write(KEY, { lastShownAt: nowMs });
  }
}
