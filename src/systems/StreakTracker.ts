/**
 * "Độ nhọ" of the CURRENT streak on one level (memory only, per session):
 *   attemptCount   attempts started in a row on this level without winning
 *   failCount      how many of those ended in a loss
 *   nearMissCount  how many of those losses were near misses
 *
 * The streak survives a trip to the menu and back to the same level (people rage-quit and return),
 * resets when the level is won or another level is played.
 * Pity level 0..3 (thresholds in levels/balance.ts → PITY_AT) drives both the kid's pity lines and
 * the silent mercy easing of the level's tune knobs.
 */
import { PITY_AT } from '../levels/balance';

export class StreakTracker {
  levelId = '';
  attemptCount = 0;
  failCount = 0;
  nearMissCount = 0;

  /** A new attempt starts on `levelId`. */
  begin(levelId: string) {
    if (levelId !== this.levelId) this.reset(levelId);
    this.attemptCount++;
  }

  fail(near: boolean) {
    this.failCount++;
    if (near) this.nearMissCount++;
  }

  win() {
    this.reset(this.levelId);
  }

  /**
   * Near misses count double-ish (they hurt more): score = fails + near misses.
   * Long-term strugglers (≥ 10 lifetime fails on the level) start at pity 1 in a new session.
   */
  pity(lifetimeFails: number): 0 | 1 | 2 | 3 {
    const score = this.failCount + this.nearMissCount;
    let lvl = PITY_AT.filter((t) => score >= t).length;
    if (lifetimeFails >= 10) lvl = Math.max(lvl, 1);
    return lvl as 0 | 1 | 2 | 3;
  }

  private reset(levelId: string) {
    this.levelId = levelId;
    this.attemptCount = 0;
    this.failCount = 0;
    this.nearMissCount = 0;
  }
}
