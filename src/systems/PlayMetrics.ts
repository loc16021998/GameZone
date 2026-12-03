/**
 * PlayMetrics: LOCAL play statistics for playtesting (localStorage only, never sent anywhere).
 *
 * Recorded per attempt when it ends: win / fail / quit, duration, fail tag, near miss.
 * Used by the hidden "Thống kê nội bộ (Dev/Test)" panel to spot levels that are too hard or too bland.
 */
import { isObj, numMap, SafeStorage, unsafeKey } from '../core/SafeStorage';

export interface LevelStats {
  attempts: number;
  wins: number;
  fails: number;
  quits: number;
  near: number;
  /** seconds of live play on this level (all attempts) */
  playTime: number;
  /** seconds spent in winning attempts (for average win time) */
  winTime: number;
  /** attempt number of the first win (0 = never won) */
  firstClearAt: number;
  /** fail reasons (FailReason.tag) → count */
  tags: Record<string, number>;
  /** "Retry now" presses after a fail on this level (retry rate = retries / fails) */
  retries: number;
}

/** Time away before a session, bucketed (the "Welcome back" thresholds). */
export const GAP_BUCKETS = ['lt6h', '6h-2d', '2-7d', '7-30d', '30d+'] as const;
export type GapBucket = (typeof GAP_BUCKETS)[number];
const H = 3600e3;
export function gapBucket(ms: number): GapBucket {
  return ms < 6 * H ? 'lt6h' : ms < 48 * H ? '6h-2d' : ms < 168 * H ? '2-7d' : ms < 720 * H ? '7-30d' : '30d+';
}

export interface MetricsData {
  version: 1;
  firstSeen: number;
  lastSeen: number;
  sessions: number;
  /** seconds the app was open and visible */
  appTime: number;
  levels: Record<string, LevelStats>;
  /** sessions by time away since the previous one (returning sessions only) */
  returns: Record<string, number>;
  /** sum of (excuse card shown → Retry pressed) in ms, for the average retry delay */
  retryMs: number;
  /** "Welcome back" card: shown / its suggested goal played */
  welcome: { shown: number; played: number };
}

export type Verdict = 'nodata' | 'hard' | 'bland' | 'ok';

const KEY = 'binh-tinh-nao/metrics/v1';

const emptyLevel = (): LevelStats => ({ attempts: 0, wins: 0, fails: 0, quits: 0, near: 0, playTime: 0, winTime: 0, firstClearAt: 0, tags: {}, retries: 0 });
/** A hidden app that comes back after this long counts as a new (returning) session. */
const RESUME_SESSION_MS = 30 * 60e3;

function sanitize(raw: unknown): MetricsData {
  const now = Date.now();
  const d: MetricsData = { version: 1, firstSeen: now, lastSeen: now, sessions: 0, appTime: 0, levels: {}, returns: {}, retryMs: 0, welcome: { shown: 0, played: 0 } };
  if (!isObj(raw)) return d;
  const num = (v: unknown, def = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : def);
  d.firstSeen = num(raw.firstSeen, now);
  d.lastSeen = num(raw.lastSeen, now);
  d.sessions = Math.floor(num(raw.sessions));
  d.appTime = num(raw.appTime);
  if (isObj(raw.levels)) {
    for (const [id, v] of Object.entries(raw.levels)) {
      if (unsafeKey(id) || !isObj(v)) continue;
      const l = emptyLevel();
      for (const k of ['attempts', 'wins', 'fails', 'quits', 'near', 'firstClearAt', 'retries'] as const) l[k] = Math.floor(num(v[k]));
      l.playTime = num(v.playTime);
      l.winTime = num(v.winTime);
      l.tags = numMap(v.tags, 0, 1e7, true);
      d.levels[id] = l;
    }
  }
  const returns = numMap(raw.returns, 0, 1e7, true);
  for (const b of GAP_BUCKETS) if (returns[b]) d.returns[b] = returns[b];
  d.retryMs = num(raw.retryMs);
  if (isObj(raw.welcome)) d.welcome = { shown: Math.floor(num(raw.welcome.shown)), played: Math.floor(num(raw.welcome.played)) };
  return d;
}

export class PlayMetrics {
  data: MetricsData;
  private visibleSince = performance.now();
  /** true while the app is visible and its time is being counted */
  private counting = !document.hidden;
  /** ms since the app was last seen (closed / hidden), null on the very first launch */
  readonly awayMs: number | null;
  /** called when the app comes back from the background after a long time (a returning session) */
  onReturn: ((awayMs: number) => void) | null = null;

  constructor() {
    const raw = SafeStorage.read(KEY);
    this.data = sanitize(raw);
    this.awayMs = raw && this.data.sessions > 0 ? Math.max(0, Date.now() - this.data.lastSeen) : null;
    this.newSession(this.awayMs);
    // app time = visible time only; flushed when hidden / closed. lastSeen = the moment we were last on screen.
    document.addEventListener('visibilitychange', () => {
      const away = Date.now() - this.data.lastSeen;
      this.flushAppTime();
      if (!document.hidden && away >= RESUME_SESSION_MS) {
        this.newSession(away);
        this.onReturn?.(away);
      }
    });
    window.addEventListener('pagehide', () => this.flushAppTime());
  }

  private newSession(awayMs: number | null) {
    this.data.sessions++;
    if (awayMs !== null) {
      const b = gapBucket(awayMs);
      this.data.returns[b] = (this.data.returns[b] ?? 0) + 1;
    }
    this.data.lastSeen = Date.now();
    this.save();
  }

  /** "Retry now" pressed `ms` after the excuse card appeared. */
  retry(id: string, ms: number) {
    this.level(id).retries++;
    this.data.retryMs += Math.max(0, Math.min(ms, 60e3));
    this.save();
  }

  /** The player just did something (e.g. answered the welcome card): "last seen" = now. */
  touch() {
    this.data.lastSeen = Date.now();
    this.save();
  }

  welcome(event: 'shown' | 'played') {
    this.data.welcome[event]++;
    this.save();
  }

  private level(id: string): LevelStats {
    return (this.data.levels[id] ??= emptyLevel());
  }

  /** One attempt ended. `seconds` = live play time of the attempt. */
  record(id: string, outcome: 'win' | 'fail' | 'quit', seconds: number, tag?: string, near = false) {
    const l = this.level(id);
    l.attempts++;
    l.playTime += Math.max(0, seconds);
    if (outcome === 'win') {
      l.wins++;
      l.winTime += seconds;
      if (!l.firstClearAt) l.firstClearAt = l.attempts;
    } else if (outcome === 'fail') {
      l.fails++;
      if (near) l.near++;
      if (tag) l.tags[tag] = (l.tags[tag] ?? 0) + 1;
    } else {
      l.quits++;
    }
    this.data.lastSeen = Date.now();
    this.save();
  }

  // ---------------------------------------------------------------- derived numbers

  get totals() {
    let attempts = 0, wins = 0, fails = 0, quits = 0, playTime = 0, retries = 0;
    let worst: { id: string; fails: number } | null = null;
    for (const [id, l] of Object.entries(this.data.levels)) {
      attempts += l.attempts;
      wins += l.wins;
      fails += l.fails;
      quits += l.quits;
      playTime += l.playTime;
      retries += l.retries;
      if (l.fails > (worst?.fails ?? 0)) worst = { id, fails: l.fails };
    }
    const appTime = this.data.appTime + (this.counting ? (performance.now() - this.visibleSince) / 1000 : 0);
    return {
      attempts, wins, fails, quits, playTime, appTime, retries,
      winRate: attempts ? wins / attempts : 0,
      worst,
      sessions: this.data.sessions,
      /** KPI 1: share of fails followed by an immediate "Retry now" */
      retryRate: fails ? Math.min(1, retries / fails) : 0,
      avgRetryMs: retries ? this.data.retryMs / retries : 0,
    };
  }

  /**
   * Heuristic, for playtesting only:
   *   hard  : < 20 % of attempts won (≥ 5 attempts), or ≥ 8 fails without a first clear, or > 30 % rage-quits
   *   bland : ≥ 80 % won, first try, and wins take < 40 % of the time limit
   */
  verdict(id: string, timeLimit: number): Verdict {
    const l = this.data.levels[id];
    if (!l || l.attempts < 3) return 'nodata';
    const winRate = l.wins / l.attempts;
    if ((l.attempts >= 5 && winRate < 0.2) || (!l.firstClearAt && l.fails >= 8) || l.quits / l.attempts > 0.3) return 'hard';
    const avgWin = l.wins ? l.winTime / l.wins : Infinity;
    if (winRate >= 0.8 && l.firstClearAt === 1 && avgWin < timeLimit * 0.4) return 'bland';
    return 'ok';
  }

  topTags(id: string, n = 3): [string, number][] {
    const l = this.data.levels[id];
    return l ? Object.entries(l.tags).sort((a, b) => b[1] - a[1]).slice(0, n) : [];
  }

  /** Pretty JSON for testers to paste back to the developer. */
  export(extra: Record<string, unknown> = {}): string {
    this.flushAppTime();
    return JSON.stringify({ exportedAt: new Date().toISOString(), ua: navigator.userAgent, ...extra, ...this.data }, null, 1);
  }

  reset() {
    const sessions = 1;
    this.data = sanitize(null);
    this.data.sessions = sessions;
    this.save();
  }

  /** Add the visible time since the last flush; only counts while the app is on screen. */
  private flushAppTime() {
    const now = performance.now();
    if (this.counting) this.data.appTime += Math.max(0, (now - this.visibleSince) / 1000);
    this.visibleSince = now;
    this.counting = !document.hidden;
    this.data.lastSeen = Date.now();
    this.save();
  }

  private save() {
    SafeStorage.write(KEY, this.data);
  }
}
