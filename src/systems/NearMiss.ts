/**
 * What a loss "feels like" — the single source of truth used by Game.onLevelLose (and the tests):
 *
 *   near      the slow-mo "SO CLOSE!!!" moment: closeness ≥ the level's near-miss threshold (0.85 by default)
 *   nearHook  the "⚡ Gỡ gạc ngay" retry hook on the excuse card, as a 0..1 progress to display, when
 *             - the player got ≥ 80 % of the way (closeness ≥ 0.8), or
 *             - they lost with < 1 s left on the clock — but NOT when the clock itself ran out
 *               (running out of time is "too slow", not "so close")
 *             null = a normal retry button.
 */
export const NEAR_HOOK_AT = 0.8;
export const ALMOST_SECONDS = 1;

export interface LossFacts {
  /** 0..1 from the level's FailReason */
  closeness: number;
  /** the loss came from the time limit */
  timedOut: boolean;
  /** seconds left on the clock when it happened */
  remaining: number;
  /** the attempt's time limit */
  limit: number;
  /** the level's resolved near-miss settings */
  /** almostSeconds: a level may widen the "< 1 s left" window (default ALMOST_SECONDS) */
  cfg: { enabled: boolean; threshold: number; almostSeconds?: number };
}

export function judgeLoss(f: LossFacts): { near: boolean; nearHook: number | null } {
  const near = f.cfg.enabled && f.closeness >= f.cfg.threshold;
  const timeProgress = f.limit > 0 ? 1 - f.remaining / f.limit : 0;
  const almostThere = !f.timedOut && f.remaining < (f.cfg.almostSeconds ?? ALMOST_SECONDS);
  const nearHook = f.closeness >= NEAR_HOOK_AT ? f.closeness : almostThere ? Math.max(f.closeness, timeProgress) : null;
  return { near, nearHook };
}
