/**
 * TransitionController: "fast, but with an emotional beat" scene transitions (portrait phone).
 *
 *   phase            when                                    ms (reduced)   beat
 *   instant_retry    "Thử lại ngay" / replay after a win      160 (90)       snap shut onto the finger: no time to cool down
 *   enter_level      a new level, the warm-up, daily, bonus   280 (180)      a panel with a short label slides away: "a new trick"
 *                    · boss / grand finale variant           320 (200)      darker, ⚠️ label, a short bump
 *   near_miss_shock  a near miss, before the excuse          180 (0)        hard brake: red edge flash + a jolt
 *   level_clear      "Next level" from the win card          300 (180)      bright burst that opens into the next level
 *   idle             nothing running
 *
 * Rules:
 *   - PURELY VISUAL. The new scene is already built underneath; the overlay only reveals it and never takes a
 *     touch (pointer-events: none, always). Every duration is shorter than the level's own intro
 *     (0.3 s on retry, 1.1 s on a new level), so a transition never adds latency.
 *   - One transition at a time: a new one cancels the running one (spammed retries restart cleanly).
 *     Exactly ONE timer is pending at most, and it always brings the phase back to `idle`.
 *   - prefers-reduced-motion: opacity-only, shorter; the near-miss flash is skipped.
 *   - Sound / haptics are optional extras: missing or throwing hooks never affect the transition.
 *
 * Unit-tested in tests/transitions.test.ts (fake timers, fake view).
 */
import type { HapticKind } from './Haptics';
import type { Sfx } from './SoundFX';

export type TransitionKind = 'instant_retry' | 'enter_level' | 'near_miss_shock' | 'level_clear';
export type TransitionPhase = 'idle' | TransitionKind;
/** flavour of the scene being entered (colours / label / a heavier beat for boss levels) */
export type TransitionVariant = 'normal' | 'hook' | 'daily' | 'challenge' | 'bonus' | 'boss' | 'finale';

export interface TransitionSpec {
  ms: number;
  reducedMs: number;
  sfx: Sfx | null;
  haptic: HapticKind | null;
}

export const TRANSITION_SPECS: Readonly<Record<TransitionKind, TransitionSpec>> = {
  // the retry button already clicked + buzzed on press: the transition itself stays silent
  instant_retry: { ms: 160, reducedMs: 90, sfx: null, haptic: null },
  enter_level: { ms: 280, reducedMs: 180, sfx: 'whoosh', haptic: null },
  // the near-miss sound + buzz already come from Feedback (one voice at a time)
  near_miss_shock: { ms: 180, reducedMs: 0, sfx: null, haptic: null },
  level_clear: { ms: 300, reducedMs: 180, sfx: 'sparkle', haptic: null },
};

/** boss / finale entries: a little longer and heavier */
export const HEAVY_ENTER: TransitionSpec = { ms: 320, reducedMs: 200, sfx: 'whoosh', haptic: 'bump' };

/** extra time before the watchdog forces `idle` (the CSS / WAAPI animation itself ends invisible anyway) */
export const GRACE_MS = 40;

export interface TransitionOptions {
  /** where the finger was, in % of the stage (instant_retry snaps onto it) */
  x?: number;
  y?: number;
  /** short context label: "Màn 5", "📅 Thử thách", "⚠️ BOSS"… */
  label?: string | null;
  variant?: TransitionVariant;
}

export interface TransitionView {
  show(kind: TransitionKind, ms: number, o: Required<Pick<TransitionOptions, 'x' | 'y' | 'variant'>> & { label: string | null; reduced: boolean }): void;
  clear(): void;
}

export interface TransitionEnv {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  now(): number;
  reducedMotion(): boolean;
  sfx?(name: Sfx): void;
  haptic?(kind: HapticKind): void;
}

export function browserTransitionEnv(extra: Pick<TransitionEnv, 'sfx' | 'haptic'> = {}): TransitionEnv {
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return {
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (id) => window.clearTimeout(id as number),
    now: () => performance.now(),
    reducedMotion: () => !!mq?.matches,
    ...extra,
  };
}

export interface TransitionLogEntry {
  kind: TransitionKind;
  ms: number;
  at: number;
  variant: TransitionVariant;
  reduced: boolean;
}

export class TransitionController {
  private current: TransitionPhase = 'idle';
  private timer: unknown = null;
  private endsAt = 0;
  /** bumps on every play / cancel: a stale timer can never end a newer transition */
  private token = 0;
  /** the last transitions (tests, ?perf snapshot) */
  readonly log: TransitionLogEntry[] = [];

  constructor(private view: TransitionView | null, private env: TransitionEnv) {}

  get phase(): TransitionPhase {
    return this.current;
  }

  get busy(): boolean {
    return this.current !== 'idle';
  }

  /** ms left in the running transition (0 when idle) */
  remaining(): number {
    return this.busy ? Math.max(0, this.endsAt - this.env.now()) : 0;
  }

  /** Duration a transition would take right now (variant + reduced motion applied). */
  duration(kind: TransitionKind, variant: TransitionVariant = 'normal'): number {
    const spec = this.spec(kind, variant);
    return this.reduced() ? spec.reducedMs : spec.ms;
  }

  /** Start a transition (cancels any running one). Returns its duration in ms (0 = skipped). */
  play(kind: TransitionKind, o: TransitionOptions = {}): number {
    this.stopTimer();
    const token = ++this.token;
    const variant = o.variant ?? 'normal';
    const reduced = this.reduced();
    const spec = this.spec(kind, variant);
    const ms = reduced ? spec.reducedMs : spec.ms;
    if (ms <= 0) {
      this.finish();
      return 0;
    }
    this.current = kind;
    this.endsAt = this.env.now() + ms;
    this.log.push({ kind, ms, at: this.env.now(), variant, reduced });
    if (this.log.length > 20) this.log.shift();
    try {
      this.view?.show(kind, ms, { x: clampPct(o.x), y: clampPct(o.y), variant, label: o.label ?? null, reduced });
    } catch {
      /* a broken view never blocks the game */
    }
    // optional extras: absent / muted / throwing audio or vibration never matter
    if (spec.sfx) safe(() => this.env.sfx?.(spec.sfx as Sfx));
    if (spec.haptic && !reduced) safe(() => this.env.haptic?.(spec.haptic as HapticKind));
    this.timer = this.env.setTimeout(() => {
      if (token !== this.token) return;
      this.timer = null;
      this.finish();
    }, ms + GRACE_MS);
    return ms;
  }

  /** Stop right now (leaving to a menu, page hidden…). Safe to call any time. */
  cancel() {
    this.token++;
    this.stopTimer();
    this.finish();
  }

  /** Watchdog for the frame loop: a transition can never outlive its duration (+ grace) even if a timer was lost. */
  tick() {
    if (this.busy && this.env.now() > this.endsAt + GRACE_MS * 4) this.cancel();
  }

  private spec(kind: TransitionKind, variant: TransitionVariant): TransitionSpec {
    return kind === 'enter_level' && (variant === 'boss' || variant === 'finale') ? HEAVY_ENTER : TRANSITION_SPECS[kind];
  }

  private reduced(): boolean {
    try {
      return this.env.reducedMotion();
    } catch {
      return false;
    }
  }

  private stopTimer() {
    if (this.timer !== null) {
      this.env.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private finish() {
    this.current = 'idle';
    this.endsAt = 0;
    safe(() => this.view?.clear());
  }
}

const clampPct = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 50);

function safe(fn: () => void) {
  try {
    fn();
  } catch {
    /* optional */
  }
}
