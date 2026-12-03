/**
 * HapticEngine: light vibration feedback via navigator.vibrate.
 *
 * Support: Android Chrome / Firefox / Samsung Internet. iOS Safari has no vibration API, and some
 * browsers throw or refuse when not inside a user gesture: every call is guarded (feature check +
 * try/catch) and simply does nothing there.
 *
 * Patterns are short on purpose (≤ 125 ms in total, nothing continuous: no annoyance, no battery drain).
 * Priority: a weaker pattern never cuts a stronger one that is still running (a level's "trap" buzz is
 * not replaced by a tap tick), and the same pattern is not restarted within 120 ms (a level cue and the
 * engine's loss feedback landing on the same frame vibrate once).
 *
 * Switches: `enabled` = the player's 📳 toggle, `silenced` = the 🔇 sound toggle (fully silent);
 * both are persisted by core/Progress.ts in localStorage (binh-tinh-nao/progress/v2: haptics, muted).
 */
export type HapticKind =
  | 'light_tap'
  | 'trap_punish'
  | 'near_miss_pulse'
  | 'win_celebrate'
  | 'bump'
  | 'fail'
  // older names, still used by levels (aliases of the ones above)
  | 'tap'
  | 'near'
  | 'win'
  | 'troll';

export const PATTERNS: Readonly<Record<HapticKind, number | readonly number[]>> = {
  /** core interactions: a barely-there tick */
  light_tap: 10,
  /** fell for a trap / fake button */
  trap_punish: [25, 30, 25],
  /** lost by a hair */
  near_miss_pulse: [20, 25, 40],
  /** level cleared */
  win_celebrate: [15, 30, 15, 30, 35],
  /** a bump / small impact inside a level */
  bump: 16,
  /** an ordinary loss */
  fail: [30, 40, 45],
  tap: 10,
  near: [20, 25, 40],
  win: [15, 30, 15, 30, 35],
  troll: [25, 30, 25],
};

/** Old name → canonical kind. */
const CANON: Partial<Record<HapticKind, HapticKind>> = { tap: 'light_tap', near: 'near_miss_pulse', win: 'win_celebrate', troll: 'trap_punish' };
export const canonical = (k: HapticKind): HapticKind => CANON[k] ?? k;

export const PRIORITY: Readonly<Record<string, number>> = { light_tap: 0, bump: 1, fail: 2, trap_punish: 3, near_miss_pulse: 4, win_celebrate: 4 };

/** The pattern for a kind, as an array of ms (on, off, on…). */
export function patternFor(kind: HapticKind): number[] {
  const p = PATTERNS[kind];
  return typeof p === 'number' ? [p] : [...p];
}

/** Total length of a pattern in ms. */
export const patternMs = (kind: HapticKind) => patternFor(kind).reduce((a, b) => a + b, 0);

type VibrateNav = { vibrate?: unknown } | null | undefined;

export class HapticEngine {
  /** the player's vibration switch (📳) */
  enabled = true;
  /** muted with the sound button (🔇 = fully silent, vibration included) */
  silenced = false;
  readonly supported: boolean;
  /** last pattern sent (debug + tests) */
  last: HapticKind | null = null;
  private busyUntil = 0;
  private busyKind: HapticKind | null = null;
  private busyAt = 0;
  private readonly nav: { vibrate(p: number | number[]): boolean } | null;
  private readonly now: () => number;

  /**
   * @param nav  the navigator to use (tests inject a fake; null = no vibration API)
   * @param now  clock in ms (tests inject a fake)
   */
  constructor(nav?: VibrateNav, now?: () => number) {
    const n: VibrateNav = nav === undefined ? (typeof navigator !== 'undefined' ? (navigator as VibrateNav) : null) : nav;
    this.supported = !!n && typeof n.vibrate === 'function';
    this.nav = this.supported ? (n as { vibrate(p: number | number[]): boolean }) : null;
    this.now = now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  }

  /** Stop any running vibration pattern (on restart / pause / mute). */
  cancel() {
    this.busyUntil = 0;
    this.busyKind = null;
    if (!this.nav) return;
    try {
      this.nav.vibrate(0);
    } catch {
      /* ignore */
    }
  }

  /** Vibrate. Returns true when a pattern was actually sent to the device. */
  fire(kind: HapticKind): boolean {
    if (!this.enabled || this.silenced || !this.nav) return false;
    const k = canonical(kind);
    const t = this.now();
    if (t < this.busyUntil && this.busyKind) {
      if ((PRIORITY[k] ?? 0) < (PRIORITY[this.busyKind] ?? 0)) return false; // don't cut a stronger pattern
      if (k === this.busyKind && t - this.busyAt < 120) return false; // same buzz twice on one frame
    }
    let ok = false;
    try {
      ok = this.nav.vibrate(patternFor(k)) !== false;
    } catch {
      return false; // some browsers throw when not triggered by a gesture
    }
    if (ok) {
      this.last = k;
      this.busyKind = k;
      this.busyAt = t;
      this.busyUntil = t + patternMs(k);
    }
    return ok;
  }
}

/** Older name kept for every import site. */
export { HapticEngine as Haptics };
