/**
 * Game clock with a smoothly changing time scale.
 * Levels receive `dt * timeScale`, which is how near-miss slow motion works
 * without levels having to know about it.
 */
export class Clock {
  timeScale = 1;
  /** Global game speed (daily "⚡ fast" rule). Independent from slow-mo, which uses timeScale. */
  base = 1;
  private target = 1;

  /** Advances the clock and returns the scaled delta time. */
  tick(realDt: number): number {
    this.timeScale += (this.target - this.timeScale) * Math.min(1, realDt * 14);
    return realDt * this.timeScale * this.base;
  }

  setScale(scale: number, instant = false) {
    this.target = scale;
    if (instant) this.timeScale = scale;
  }
}
