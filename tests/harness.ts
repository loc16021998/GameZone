/**
 * Deterministic level simulator for unit tests.
 *
 * Uses the REAL engine pieces a level talks to (LevelManager, Input, Juice, SoundFXEngine, HapticEngine, Feedback) plus the
 * real GameStateMachine, ExcuseSystem and near-miss rule (judgeLoss), and replaces only what is not
 * game logic:
 *   - time: fixed 1/120 s steps driven by the test (no rAF, no real clock)
 *   - randomness: Math.random is seeded (mulberry32) → every run is identical
 *   - canvas: a no-op 2D context (render() still runs every few frames, so drawing code can't crash)
 *   - fingers: fed straight into Input's pointer handlers, in virtual coordinates
 *   - performance.now(): follows the simulated clock, so finger SPEED (Input velocity) is deterministic too
 *   - audio / vibration: a strict fake AudioContext (already unlocked) and a fake navigator.vibrate, so every
 *     sound recipe really runs and `cues` / `sounds` / `vibrations` show what the player would hear and feel
 */
import { expect, vi } from 'vitest';
import { resolveEffects } from '../src/config/effects';
import { Feedback, lossFeedback, type Cue } from '../src/core/Feedback';
import { canonical, Haptics, PRIORITY } from '../src/core/Haptics';
import { Input } from '../src/core/Input';
import { SoundFX } from '../src/core/SoundFX';
import { GameStateMachine, type GameState, type StatePayloads } from '../src/core/GameStateMachine';
import type { Excuse } from '../src/data/excuses';
import { levelRegistry } from '../src/levels/LevelRegistry';
import hookLevel, { HOOK_ID } from '../src/levels/special/hook';
import type { FailReason, LevelDef } from '../src/levels/types';
import { ExcuseSystem } from '../src/systems/ExcuseSystem';
import { Juice } from '../src/systems/Juice';
import { LevelManager } from '../src/systems/LevelManager';
import { judgeLoss } from '../src/systems/NearMiss';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { fakeAudioCtor, FakeVibrate } from './fakeAudio';

export const DT = 1 / 120;
export const H = 740;

export function seedRandom(seed: number) {
  let a = seed >>> 0;
  const rng = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  vi.spyOn(Math, 'random').mockImplementation(rng);
}

/** A 2D context that accepts every call and property (drawing is not what we test). */
export function fakeCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop() {} };
  const base: Record<string | symbol, unknown> = {
    measureText: (s: string) => ({ width: String(s).length * 8 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  return new Proxy(base, {
    get: (t, k) => (k in t ? t[k] : () => undefined),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

export function setMultiTouch(points: number) {
  Object.defineProperty(navigator, 'maxTouchPoints', { value: points, configurable: true });
}

export type Outcome =
  | { kind: 'win' }
  | { kind: 'lose'; reason: FailReason; near: boolean; nearHook: number | null; excuse: Excuse; remaining: number };

type P = { pointerId: number; clientX: number; clientY: number; target: null; button: number };
type InputInternals = { onDown(e: P): void; onTouchDown(e: P): void; onMove(e: P): void; onTouchMove(e: P): void; onUp(e: P): void; onTouchUp(e: P): void };

export class Sim {
  readonly def: LevelDef;
  readonly input: Input;
  readonly lm: LevelManager;
  readonly fsm: GameStateMachine;
  readonly excuses = new ExcuseSystem();
  readonly audio = new SoundFX({ AudioContext: fakeAudioCtor, doc: null });
  readonly vib = new FakeVibrate();
  readonly haptics = new Haptics(this.vib, () => this.clockMs);
  readonly feedback = new Feedback(this.audio, this.haptics, () => this.clockMs);
  outcome: Outcome | null = null;
  /** every state the machine entered, in order */
  states: GameState[] = [];
  private frame = 0;
  private g = fakeCtx();
  private stage = document.createElement('div');
  /** simulated wall clock (ms) behind performance.now() */
  private clockMs = 1000;
  private layer = document.createElement('div');

  constructor(levelId: string, private opts: { fails?: number; pity?: number } = {}) {
    vi.spyOn(performance, 'now').mockImplementation(() => this.clockMs);
    this.audio.unlock(); // as after the player's first tap
    // the warm-up (levels/special/hook.ts) is not in the registry on purpose: load it by id
    const def = levelId === HOOK_ID ? (hookLevel as unknown as LevelDef) : levelRegistry.list().find((d) => d.id === levelId);
    if (!def) throw new Error(`no level ${levelId}`);
    this.def = def;
    this.input = new Input(this.stage, (x, y) => ({ x, y })); // identity: tests speak virtual coordinates
    this.lm = new LevelManager(this.layer, {
      input: this.input,
      audio: this.audio,
      haptics: this.haptics,
      feedback: this.feedback,
      fx: new Juice(),
      size: () => ({ W: 360, H }),
    });
    const none = {};
    this.fsm = new GameStateMachine({
      menu: none,
      level_select: none,
      excuse_dex: none,
      locker: none,
      playing: { enter: () => this.start() },
      win: { enter: () => (this.outcome = { kind: 'win' }) },
      fail_excuse: { enter: (p) => this.onFail(p) },
    });
    const go = this.fsm.go.bind(this.fsm);
    this.fsm.go = ((to: GameState, ...rest: [never]) => {
      const ok = go(to, ...rest);
      if (ok) this.states.push(to);
      return ok;
    }) as typeof this.fsm.go;
    this.fsm.go('menu');
    this.fsm.go('playing', { index: levelRegistry.indexOf(levelId) });
  }

  /** (Re)start the level exactly like the game does: a fresh instance, input forgotten, then live. */
  private start() {
    this.outcome = null;
    this.frame = 0;
    this.audio.newScene(); // like Game.enterPlaying: the last attempt's tails are cut
    this.haptics.cancel();
    this.input.reset();
    this.lm.start(this.def, this.opts.fails ?? 0, this.opts.pity ?? 0, {
      win: () => {
        if (this.fsm.go('win', { time: this.lm.time, newBest: false })) this.feedback.win(); // same call as Game.onLevelWin
      },
      lose: (reason) => {
        const closeness = reason.closeness ?? 0;
        const limit = this.def.timeLimit;
        const remaining = Math.max(0, limit - this.lm.time);
        const { near, nearHook } = judgeLoss({ closeness, timedOut: this.lm.timedOut, remaining, limit, cfg: resolveEffects(this.def.effects).nearMiss });
        this.lastLoss = { near, nearHook, remaining };
        this.feedback.loss(reason.tag, near, FOOLED_TAG.test(reason.tag)); // same call as Game.onLevelLose
        this.fsm.go('fail_excuse', { reason, near, fails: (this.opts.fails ?? 0) + 1, nearHook });
      },
    });
    this.lm.active = true;
  }

  /** cues fired so far (levels + engine), oldest first */
  get cues(): Cue[] {
    return this.feedback.log;
  }
  /** sounds actually synthesized so far */
  get sounds() {
    return this.audio.history;
  }
  /** vibration patterns actually sent */
  get vibrations() {
    return this.vib.patterns;
  }

  private lastLoss = { near: false, nearHook: null as number | null, remaining: 0 };

  private onFail(p: StatePayloads['fail_excuse']) {
    const excuse = this.excuses.pick(p.reason.tag, p.fails, p.near);
    this.outcome = { kind: 'lose', reason: p.reason, near: p.near, nearHook: p.nearHook, excuse, remaining: this.lastLoss.remaining };
  }

  /** "Thử lại ngay": fail_excuse → playing (same transition the game uses). */
  retry() {
    if (!this.fsm.go('playing', { index: levelRegistry.indexOf(this.def.id), quick: true })) throw new Error(`retry refused from ${this.fsm.state}`);
  }

  get state() {
    return this.fsm.state;
  }

  get time() {
    return this.lm.time;
  }

  /** The level's own debug snapshot (positions, counters…). */
  get d(): Record<string, number | string | boolean> {
    return this.lm.inst?.debug?.() ?? {};
  }

  // ---------------------------------------------------------------- time
  /** Advance `seconds` of game time (stops early once the attempt is decided). */
  step(seconds: number, each?: () => void) {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n && this.state === 'playing'; i++) this.tick(each);
  }

  /** Step until `pred` is true or the attempt ends / `maxSeconds` pass. Returns whether pred became true. */
  until(pred: () => boolean, maxSeconds = 30, each?: () => void): boolean {
    const n = Math.round(maxSeconds / DT);
    for (let i = 0; i < n; i++) {
      if (pred()) return true;
      if (this.state !== 'playing') return pred();
      this.tick(each);
    }
    return pred();
  }

  private tick(each?: () => void) {
    each?.();
    if (this.state !== 'playing') return;
    this.clockMs += DT * 1000;
    this.input.update(DT); // velocity decay, exactly like the game loop
    this.lm.update(DT);
    if (this.state === 'playing' && !this.lm.over && this.lm.time >= this.def.timeLimit) this.lm.timeout();
    // the game keeps animating the level during the ending beat: emulate a short one
    if (++this.frame % 4 === 0 && this.lm.inst) this.lm.render(this.g);
  }

  /** Let the level's own win / lose animation finish (some levels call win() a few frames later). */
  settle(seconds = 1) {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n && this.state === 'playing'; i++) this.tick();
  }

  // ---------------------------------------------------------------- fingers (virtual coordinates)
  private ev(id: number, x: number, y: number): P {
    return { pointerId: id, clientX: x, clientY: y, target: null, button: 0 };
  }
  private get raw() {
    return this.input as unknown as InputInternals;
  }
  down(x: number, y: number, id = 1) {
    const e = this.ev(id, x, y);
    this.raw.onDown(e);
    this.raw.onTouchDown(e);
  }
  move(x: number, y: number, id = 1) {
    const e = this.ev(id, x, y);
    this.raw.onMove(e);
    this.raw.onTouchMove(e);
  }
  up(x: number, y: number, id = 1) {
    const e = this.ev(id, x, y);
    this.raw.onUp(e);
    this.raw.onTouchUp(e);
  }
  tap(x: number, y: number, id = 1) {
    this.down(x, y, id);
    this.up(x, y, id);
  }
  /** Drag in `steps` moves, one frame apart. */
  drag(x0: number, y0: number, x1: number, y1: number, steps = 10, id = 1, release = true) {
    this.down(x0, y0, id);
    for (let k = 1; k <= steps; k++) {
      this.move(x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, id);
      this.step(DT);
    }
    if (release) this.up(x1, y1, id);
  }

  /** Listener sets registered by levels on Input (must be 0 after a stop: no leaks between attempts). */
  get inputListeners() {
    const i = this.input as unknown as { handlers: Record<string, Set<unknown>>; touchHandlers: Record<string, Set<unknown>> };
    return Object.values(i.handlers).reduce((n, s) => n + s.size, 0) + Object.values(i.touchHandlers).reduce((n, s) => n + s.size, 0);
  }

  dispose() {
    this.lm.stop();
  }
}

/** The sample pack, in play order: part 1 (pack levels 1–10 = folders 18–27), part 2 (11–20 = 28–37), the bosses (21–23 = 38–40). */
export const PACK1 = ['18-polite-door', '19-skip-ad', '20-boss-watch', '21-bubble-tea', '22-elevator', '23-battery', '24-group-photo', '25-crush-text', '26-runaway-flag', '27-final-cup'] as const;
export const PACK2 = ['28-raise-hand', '29-hide-draft', '30-school-bell', '31-lunch-box', '32-sticky-rice-queue', '33-nail-clip', '34-fold-blanket', '35-qr-pay', '36-what-to-eat', '37-snooze-alarm'] as const;
export const BOSS = '38-boss-gauntlet' as const;
/** pack levels 22–23: the second boss and the grand finale (the last level of the game) */
export const PARADOX = '39-paradox-cup' as const;
export const FINALE = '40-grand-finale' as const;
export const PACK = [...PACK1, ...PACK2, BOSS, PARADOX, FINALE] as const;
/** Levels AFTER the grand finale (which stays level 40): pack "Đời Thường" 41–45, pack 2 46–50 + the mini-boss 51 + the misdirection boss 52, content update v1.2 53–56. */
export const EXTRA = ['41-alarm-swap', '42-queue-gap', '43-lift-wait', '44-quick-sign', '45-flash-checkout', '46-wink-shuffle', '47-steady-hold', '48-offbeat-countdown', '49-lane-switch', '50-thinking-button', '51-gate-guard', '52-magic-show', '53-sneaky-cart', '54-light-change', '55-otp-code', '56-stoppage-shot', '57-typing-dots', '58-short-change', '59-puddle-dodge', '60-queue-number', '61-zipper-snag', '62-route-home', '63-noodle-timer', '64-snack-swipe', '65-bus-wave', '66-dead-socket', '67-cafe-wifi', '68-upload-deadline'] as const;
/** Excuse tag family of each extra-pack level. */
export const EXTRA_FAMILY: Record<(typeof EXTRA)[number], string> = {
  '41-alarm-swap': 'wake',
  '42-queue-gap': 'line',
  '43-lift-wait': 'lift',
  '44-quick-sign': 'sign',
  '45-flash-checkout': 'order',
  '46-wink-shuffle': 'wink',
  '47-steady-hold': 'steady',
  '48-offbeat-countdown': 'count',
  '49-lane-switch': 'lane',
  '50-thinking-button': 'think',
  '51-gate-guard': 'guard',
  '52-magic-show': 'magic',
  '53-sneaky-cart': 'cart',
  '54-light-change': 'light',
  '55-otp-code': 'otp',
  '56-stoppage-shot': 'kick',
  '57-typing-dots': 'typing',
  '58-short-change': 'change',
  '59-puddle-dodge': 'puddle',
  '60-queue-number': 'ticket',
  '61-zipper-snag': 'zip',
  '62-route-home': 'route',
  '63-noodle-timer': 'noodle',
  '64-snack-swipe': 'snack',
  '65-bus-wave': 'bus',
  '66-dead-socket': 'plug',
  '67-cafe-wifi': 'wifi',
  '68-upload-deadline': 'upload',
};
/** Each level's excuse tag family ("door" covers "door.push", "door.slow"…). */
export const FAMILY: Record<(typeof PACK)[number], string> = {
  '18-polite-door': 'door',
  '19-skip-ad': 'ad',
  '20-boss-watch': 'boss',
  '21-bubble-tea': 'tea',
  '22-elevator': 'elevator',
  '23-battery': 'battery',
  '24-group-photo': 'photo',
  '25-crush-text': 'text',
  '26-runaway-flag': 'flag',
  '27-final-cup': 'final',
  '28-raise-hand': 'hand',
  '29-hide-draft': 'draft',
  '30-school-bell': 'bell',
  '31-lunch-box': 'lunch',
  '32-sticky-rice-queue': 'queue',
  '33-nail-clip': 'nail',
  '34-fold-blanket': 'blanket',
  '35-qr-pay': 'pay',
  '36-what-to-eat': 'food',
  '37-snooze-alarm': 'alarm',
  '38-boss-gauntlet': 'gauntlet',
  '39-paradox-cup': 'paradox',
  '40-grand-finale': 'finale',
};
/** An excuse tag applies to a loss tag (same rule as ExcuseSystem). */
export const applies = (excuseTag: string, reasonTag: string) => excuseTag === 'any' || reasonTag === excuseTag || reasonTag.startsWith(excuseTag + '.');

/**
 * The player heard and felt the right thing for the outcome (same rules as Game):
 *   win  → the last cue is win_level and the device got the win_celebrate pattern
 *   loss → the loss plan of lossFeedback(): the trick's cue (from the level or the engine), then
 *          near_miss / fail_excuse; the last vibration is the plan's pattern, or a STRONGER one the
 *          level had just started (a weaker buzz never cuts it).
 */
export function expectFeedback(sim: Sim) {
  const o = sim.outcome;
  if (!o) throw new Error('no outcome');
  if (o.kind === 'win') {
    expect(sim.cues.at(-1)).toBe('win_level');
    expect(sim.haptics.last).toBe('win_celebrate');
    return;
  }
  const plan = lossFeedback(o.reason.tag, o.near, FOOLED_TAG.test(o.reason.tag));
  expect(sim.cues.at(-1), `loss cue for ${o.reason.tag}`).toBe(plan.cue);
  if (plan.trick) expect(sim.cues, `trick cue for ${o.reason.tag}`).toContain(plan.trick);
  const last = sim.haptics.last;
  expect(last, `vibration for ${o.reason.tag}`).not.toBeNull();
  expect(PRIORITY[canonical(last!)], `${last} vs ${plan.haptic} for ${o.reason.tag}`).toBeGreaterThanOrEqual(PRIORITY[plan.haptic]);
}
