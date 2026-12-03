/**
 * How long the instruction banner stays at the start of a level (the level is frozen meanwhile, its timer not started).
 *   - first entry: long enough to READ it, scaled by the text length (2 s … 3.2 s)
 *   - a tap (finger lifted) after INTRO_SKIP_AFTER starts the level right away: veterans never wait
 *   - "Thử lại ngay": 0.3 s, the whole restart stays < 0.5 s
 */
export const INTRO_MIN = 2.0;
export const INTRO_MAX = 3.2;
export const INTRO_BASE = 1.2;
export const INTRO_PER_CHAR = 0.025;
export const INTRO_QUICK = 0.3;
/** a tap can only skip the banner once it has been up this long (no accidental skip by a still-tapping finger) */
export const INTRO_SKIP_AFTER = 0.8;

export function introSeconds(instruction: string, quick: boolean): number {
  if (quick) return INTRO_QUICK;
  const chars = [...instruction.trim()].length;
  return Math.min(INTRO_MAX, Math.max(INTRO_MIN, INTRO_BASE + chars * INTRO_PER_CHAR));
}

/** may a tap end the intro now? (`elapsed` = seconds since the banner appeared) */
export const canSkipIntro = (elapsed: number, quick: boolean) => !quick && elapsed >= INTRO_SKIP_AFTER;
