/**
 * Feedback: ONE call = the right sound + the right vibration for a game event or a trick.
 *
 *   cue                sound (SoundFXEngine)   vibration (HapticEngine)   when
 *   tap_ui             tap_ui                  light_tap                  any UI button / core tap
 *   reverse_trap       reverse_trap            trap_punish                did it backwards, pressed a trap / fake button
 *   dodge_button       dodge_button            light_tap                  a button slides away from the finger
 *   caught_sneak       caught_sneak            trap_punish                caught red-handed, a sneeze, a head turning back
 *   physics_wobble     physics_wobble          bump                       lost balance, spilled, dropped, tore
 *   near_miss          near_miss               near_miss_pulse            lost by a hair (engine)
 *   fail_excuse        fail_excuse             fail                       an ordinary loss (engine)
 *   win_level          win_level               win_celebrate              level cleared (engine)
 *
 * Levels call `ctx.cue(name)` at the trick's moment (systems/LevelManager wires it). On every loss the
 * engine plays the trick's cue from the loss CONTEXT (lossFeedback: the same contexts as the excuses)
 * unless the level just did, then the loss sound; on a win, cue('win_level').
 * Both stay pure logic-wise: without Web Audio / vibration
 * every call is a no-op, and `log` records the cues for tests and the ?perf overlay.
 */
import type { HapticEngine, HapticKind } from './Haptics';
import type { PlayOpts, Sfx, SoundFXEngine } from './SoundFX';
import { lossContexts } from '../systems/ExcuseSelector';

export const CUES = ['tap_ui', 'reverse_trap', 'dodge_button', 'caught_sneak', 'physics_wobble', 'near_miss', 'fail_excuse', 'win_level'] as const;
export type Cue = (typeof CUES)[number];

export const CUE_MAP: Readonly<Record<Cue, { sfx: Sfx; haptic: HapticKind }>> = {
  tap_ui: { sfx: 'tap_ui', haptic: 'light_tap' },
  reverse_trap: { sfx: 'reverse_trap', haptic: 'trap_punish' },
  dodge_button: { sfx: 'dodge_button', haptic: 'light_tap' },
  caught_sneak: { sfx: 'caught_sneak', haptic: 'trap_punish' },
  physics_wobble: { sfx: 'physics_wobble', haptic: 'bump' },
  near_miss: { sfx: 'near_miss', haptic: 'near_miss_pulse' },
  fail_excuse: { sfx: 'fail_excuse', haptic: 'fail' },
  win_level: { sfx: 'win_level', haptic: 'win_celebrate' },
};

export interface CueOpts extends PlayOpts {
  /** false = vibration only */
  sound?: boolean;
  /** false = sound only */
  haptic?: boolean;
}

/** Loss context → the trick's own cue (timeouts / lost rules have none: only the fail sound). */
export function trickCue(reasonTag: string): Cue | null {
  const ctx = lossContexts(reasonTag);
  if (ctx.includes('reverse_input')) return 'reverse_trap';
  if (ctx.includes('caught_sneak')) return 'caught_sneak';
  if (ctx.includes('physics_fail')) return 'physics_wobble';
  return null;
}

/** seconds between the trick sound and the fail jingle (no muddy overlap) */
export const FAIL_DELAY = 0.28;
/** a level cue this recent already told the trick: the engine doesn't repeat it */
export const RECENT_CUE_MS = 250;

export interface LossPlan {
  /** the trick's sound first (null = none) */
  trick: Cue | null;
  /** then the loss sound */
  cue: 'near_miss' | 'fail_excuse';
  /** delay of the loss sound (s) */
  delay: number;
  haptic: HapticKind;
}

/**
 * The engine's feedback for a loss (pure):
 *   near miss                         → near_miss sound + near_miss_pulse (the tension is the point: no trick sound)
 *   trap / backwards / caught         → trick sound, fail_excuse 0.28 s later, trap_punish
 *   physics (spill, fall, tear)       → physics_wobble, fail_excuse 0.28 s later, fail
 *   timeout / lost the rules / other  → fail_excuse, fail
 * `fooled` (Hall of Fame FOOLED_TAG) always vibrates trap_punish.
 */
export function lossFeedback(reasonTag: string, near: boolean, fooled: boolean): LossPlan {
  if (near) return { trick: null, cue: 'near_miss', delay: 0, haptic: 'near_miss_pulse' };
  const trick = trickCue(reasonTag);
  const trap = fooled || trick === 'reverse_trap' || trick === 'caught_sneak';
  return { trick, cue: 'fail_excuse', delay: trick ? FAIL_DELAY : 0, haptic: trap ? 'trap_punish' : 'fail' };
}

const LOG = 60;

/** A level that plays its own "level cleared" fanfare at the win (12 levels did): the engine's win_level then only
 * vibrates. Both are the same C-E-G-C run, a few hundred ms apart = a smeared, doubled jingle. `clear` lasts ~0.9 s and
 * some levels call win() up to 0.8 s after it. (`win` is not listed: only level 52 plays it, for its FAKE victory.) */
export const LEVEL_FANFARES = ['clear'] as const;
export const FANFARE_MS = 1000;

export class Feedback {
  /** the last cues (newest last): tests + debug */
  readonly log: Cue[] = [];
  private lastAt = new Map<Cue, number>();

  constructor(
    readonly audio: Pick<SoundFXEngine, 'play'> & Partial<Pick<SoundFXEngine, 'playedWithin'>>,
    readonly haptics: Pick<HapticEngine, 'fire'>,
    private readonly now: () => number = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  ) {}

  cue(name: Cue, o: CueOpts = {}) {
    const m = CUE_MAP[name];
    this.log.push(name);
    if (this.log.length > LOG) this.log.shift();
    this.lastAt.set(name, this.now());
    if (o.sound !== false) this.audio.play(m.sfx, o);
    if (o.haptic !== false) this.haptics.fire(m.haptic);
  }

  /** true when `name` was cued less than RECENT_CUE_MS ago */
  recently(name: Cue): boolean {
    const t = this.lastAt.get(name);
    return t !== undefined && this.now() - t < RECENT_CUE_MS;
  }

  /** The engine's win feedback: win_level, but silent (vibration only) if the level just played its own fanfare. */
  win(): void {
    const own = this.audio.playedWithin?.(LEVEL_FANFARES, FANFARE_MS) ?? false;
    this.cue('win_level', own ? { sound: false } : {});
  }

  /** The engine's loss feedback (see lossFeedback). Returns the plan it played. */
  loss(reasonTag: string, near: boolean, fooled: boolean): LossPlan {
    const plan = lossFeedback(reasonTag, near, fooled);
    if (plan.trick && !this.recently(plan.trick)) this.cue(plan.trick, { haptic: false });
    this.cue(plan.cue, { haptic: false, delay: plan.delay });
    this.haptics.fire(plan.haptic);
    return plan;
  }
}
