/**
 * Effect switches. ONE place to tune or disable the "emotional" features:
 *   - global defaults below,
 *   - per-level overrides via `effects` in defineLevel({...}),
 *   - `?fx=off` in the URL or the OS "reduce motion" setting tone everything down.
 */

export interface TrollConfig {
  enabled: boolean;
  /** UI elements step away (max 10px) when a finger comes close. Never under the finger. */
  dodge: boolean;
  /** HUD shakes slightly under time pressure. */
  wobble: boolean;
  /** Sarcastic bubbles + smug face swaps. */
  sass: boolean;
  /** 0..1 multiplier for dodge distance and wobble angle. */
  intensity: number;
}

export interface NearMissConfig {
  enabled: boolean;
  /** FailReason.closeness at or above this counts as "so close". */
  threshold: number;
  /** Full freeze before slow-mo (seconds, real time). */
  hitStop: number;
  slowScale: number;
  /** Slow-mo duration (seconds, real time). */
  slowTime: number;
  zoom: number;
  /** Camera shake amplitude (virtual px). */
  shake: number;
  /** Short jolt of the whole frame (CSS). */
  frameJolt: boolean;
  /** How long the dazed kid stares before the excuse appears. */
  dazedTime: number;
  /** Winning with almost no time left also gets a (shorter) slow-mo "PHEW!". */
  clutchWin: boolean;
  /** Remaining time fraction that counts as a clutch win. */
  clutchFrac: number;
  /** Losing with less than this many seconds left (not by timeout) offers the "Gỡ gạc ngay" hook. */
  almostSeconds: number;
}

export interface LevelEffects {
  trollUI?: Partial<TrollConfig> | false;
  nearMiss?: Partial<NearMissConfig> | false;
}

export interface ResolvedEffects {
  trollUI: TrollConfig;
  nearMiss: NearMissConfig;
}

export const DEFAULT_EFFECTS: ResolvedEffects = {
  trollUI: { enabled: true, dodge: true, wobble: true, sass: true, intensity: 1 },
  nearMiss: {
    enabled: true,
    threshold: 0.85,
    hitStop: 0.09,
    slowScale: 0.16,
    slowTime: 0.9,
    zoom: 1.45,
    shake: 7,
    frameJolt: true,
    dazedTime: 0.9,
    clutchWin: true,
    clutchFrac: 0.15,
    almostSeconds: 1,
  },
};

function globallyOff(): boolean {
  try {
    return new URLSearchParams(location.search).get('fx') === 'off';
  } catch {
    return false;
  }
}

function reducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function resolveEffects(level?: LevelEffects): ResolvedEffects {
  const trollUI: TrollConfig = { ...DEFAULT_EFFECTS.trollUI };
  const nearMiss: NearMissConfig = { ...DEFAULT_EFFECTS.nearMiss };

  if (level?.trollUI === false) trollUI.enabled = false;
  else Object.assign(trollUI, level?.trollUI);
  if (level?.nearMiss === false) nearMiss.enabled = false;
  else Object.assign(nearMiss, level?.nearMiss);

  if (globallyOff()) {
    trollUI.enabled = false;
    nearMiss.enabled = false;
  }
  if (reducedMotion()) {
    // keep the jokes, drop the motion
    trollUI.dodge = false;
    trollUI.wobble = false;
    nearMiss.shake = 0;
    nearMiss.frameJolt = false;
    nearMiss.zoom = Math.min(nearMiss.zoom, 1.1);
  }
  return { trollUI, nearMiss };
}
