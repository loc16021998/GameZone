/**
 * Per-level countdown. Ticks with *scaled* time, so slow-motion also slows the clock,
 * and it only runs while the level is live (not during intro or result overlays).
 */
export class LevelTimer {
  elapsed = 0;
  private running = false;

  constructor(public limit = 1) {}

  get isRunning() {
    return this.running;
  }

  reset(limit: number) {
    this.limit = limit;
    this.elapsed = 0;
    this.running = false;
  }

  start() {
    this.running = true;
  }

  stop() {
    this.running = false;
  }

  tick(dt: number) {
    if (this.running) this.elapsed += dt;
  }

  get remaining() {
    return Math.max(0, this.limit - this.elapsed);
  }

  /** 1 → 0 as time runs out (for the HUD bar). */
  get fraction() {
    return this.remaining / this.limit;
  }

  get expired() {
    return this.elapsed >= this.limit;
  }
}
