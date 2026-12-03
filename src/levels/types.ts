/**
 * The contract between the engine and a level.
 * A level never imports engine internals. It only gets a LevelContext.
 */
import type { Input, PointerEvt, Vec } from '../core/Input';
import type { SoundFX } from '../core/SoundFX';
import type { Haptics } from '../core/Haptics';
import type { Cue, CueOpts } from '../core/Feedback';
import type { Juice } from '../systems/Juice';
import type { Lang } from '../i18n';
import type { LevelEffects } from '../config/effects';

export type { Vec };

export interface FailReason {
  /** Used to pick excuses: e.g. "physics.cat", "timing.caught", "time.out". */
  tag: string;
  /** 0..1, how close the player was to winning. >= 0.85 triggers near-miss slow-mo. */
  closeness?: number;
  /** Where the camera zooms during the near-miss. */
  focus?: Vec;
}

/** Every level must provide at least these strings, in every language. */
export interface LevelStrings {
  title: string;
  instruction: string;
  /** Unlocked after 3 / 6 / 10 fails. */
  hints: string[];
}

/** Numeric tuning knobs of a level (speeds, durations, radii...). See levels/balance.ts. */
export type Tune = Record<string, number>;

export interface LevelContext<S extends LevelStrings = LevelStrings, T extends Tune = Tune> {
  /** Virtual screen size. W is always 360; H is 600–800 depending on the phone. */
  readonly W: number;
  readonly H: number;
  readonly input: Input;
  readonly audio: SoundFX;
  /** Light vibration (no-op where unsupported). */
  readonly haptics: Haptics;
  /**
   * Sound + vibration for a trick / event, in one call (core/Feedback.ts):
   * reverse_trap · dodge_button · caught_sneak · physics_wobble · tap_ui (the engine handles
   * near_miss / fail_excuse / win_level itself). A no-op without Web Audio / vibration.
   */
  readonly cue: (name: Cue, o?: CueOpts) => void;
  readonly fx: Juice;
  readonly lang: Lang;
  /** This level's strings in the current language. */
  readonly s: S;
  /** How many times the player already failed this level (lifetime). */
  readonly failCount: number;
  /**
   * Tuning knobs for THIS attempt: the level's defaults, overridden by levels/balance.ts,
   * then eased by the mercy rules for the current pity level. Read these instead of constants.
   */
  readonly tune: Readonly<T>;
  /** 0 = normal, 1..3 = the kid feels sorry for you (more consecutive fails / near misses). */
  readonly pity: number;
  /** Time limit of this level in seconds (from levels/balance.ts). */
  readonly timeLimit: number;
  /** Seconds since the level started (scaled by slow-mo). */
  readonly time: number;
  /** True once win() or lose() has been called. */
  readonly over: boolean;
  /** Mount a DOM element in the level layer. It is removed automatically on restart. */
  addDom<T extends HTMLElement>(el: T): T;
  /** Subscribe to input. Only fires while the level is being played; auto-unsubscribed. */
  on(evt: PointerEvt, fn: (p: Vec, target: EventTarget | null) => void): void;
  /**
   * MULTI-TOUCH: every finger with its pointer id (`on` only follows the first finger).
   * Same rules as `on`: only while playing, auto-unsubscribed on restart. Optional to use.
   */
  onTouch(evt: PointerEvt, fn: (p: Vec, id: number) => void): void;
  /** True when the device reports 2+ simultaneous touch points (plan a 1-finger fallback otherwise). */
  readonly multiTouch: boolean;
  win(focus?: Vec): void;
  lose(reason: FailReason): void;
}

export interface LevelInstance {
  update(dt: number): void;
  render(g: CanvasRenderingContext2D): void;
  /** Called when the time limit runs out (unless surviveToWin). Default: { tag: 'time.out' }. */
  timeoutReason?(): FailReason;
  dispose?(): void;
  /** Optional internal state for ?perf / automated tests (never shown to players). */
  debug?(): Record<string, number | string | boolean>;
}

/** Main mechanic, shown as a badge in level select. */
export type Mechanic =
  | 'troll-ui' | 'timing' | 'physics' | 'environment' | 'patience'
  | 'misdirection' | 'rules' | 'mixed';

export interface LevelDef<S extends LevelStrings = LevelStrings, T extends Tune = Tune> {
  /** Folder-style id ("06-my-level"), also used for save data. Levels are ordered by id. */
  id: string;
  mechanic: Mechanic;
  /** Seconds. */
  timeLimit: number;
  /** Per-level switches for TrollUILayer / near-miss moment (see config/effects.ts). Omit = defaults. */
  effects?: LevelEffects;
  /** If true, reaching the time limit is a WIN (survival levels). */
  surviveToWin?: boolean;
  /** Default tuning knobs. Every number a designer may want to tweak lives here, not in the logic. */
  tune?: T;
  /** Filled from levels/balance.ts by the registry: per-pity easing of tune knobs. */
  mercy?: Partial<Record<keyof T & string, number>>;
  /** Filled from levels/balance.ts by the registry: the kid's pity lines (levels 1..3). */
  pity?: Record<Lang, [string, string, string]>;
  strings: Record<Lang, S>;
  /** Build a fresh instance. Called on every (re)start, so keep it cheap. */
  create(ctx: LevelContext<S, T>): LevelInstance;
}

/** Identity helper that gives full type inference for a level's own strings. */
export function defineLevel<S extends LevelStrings, T extends Tune = Tune>(def: LevelDef<S, T>): LevelDef<S, T> {
  return def;
}
