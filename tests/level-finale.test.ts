/**
 * The last two levels: pack 22 = folder 39 "Vũ Trụ Nghịch Lý 99%" (22 s) and
 * pack 23 = folder 40 "Đêm Chung Kết Của Sự Bình Tĩnh" (25 s, the last level of the game).
 * Win / every way to lose / near miss / reset, on 5 RNG seeds.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resolveEffects } from '../src/config/effects';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { ITEMS } from '../src/systems/Locker';
import { BEATS } from '../src/systems/Rhythm';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { FINALE, PARADOX, seedRandom, setMultiTouch, Sim, type Outcome, expectFeedback } from './harness';
import { fitsLoss } from '../src/systems/ExcuseSelector';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);
type Lose = Extract<Outcome, { kind: 'lose' }>;

function expectWin(sim: Sim, what: string) {
  sim.settle(1.5);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, t=${sim.time.toFixed(2)}, ${JSON.stringify(sim.d)})`).toBe('win');
  expect(sim.states.at(-1)).toBe('win');
  expectFeedback(sim);
}
function expectLose(sim: Sim, tag: string, what: string): Lose {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, ${JSON.stringify(sim.d)})`).toBe('lose');
  const o = sim.outcome as Lose;
  expect(o.reason.tag).toBe(tag);
  expect(sim.states.at(-1)).toBe('fail_excuse');
  expect(fitsLoss(o.excuse, o.reason.tag, o.near), `excuse ${o.excuse.tag} for ${tag}`).toBe(true);
  expectFeedback(sim);
  return o;
}
const isNear = (o: Lose) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;

beforeEach(() => setMultiTouch(5));

describe('registration', () => {
  it('39 and 40 close the main journey; the grand finale (level 40) plays the ending and gives a title, the extra pack comes after', () => {
    expect(levelRegistry.ids().slice(38, 40)).toEqual([PARADOX, FINALE]);
    expect(levelRegistry.indexOf(FINALE)).toBe(39);
    expect(levelRegistry.list()[39].timeLimit).toBe(25);
    expect(levelRegistry.ids().slice(40).every((id) => Number(id.slice(0, 2)) > 40)).toBe(true);
    expect(levelRegistry.list()[levelRegistry.indexOf(PARADOX)].timeLimit).toBe(22);
    const finale = BEATS.find((b) => b.kind === 'finale');
    expect(finale?.after).toBe(40);
    expect(ITEMS.find((i) => i.id === 'hat.trophy')?.need).toEqual({ stat: 'finale', n: 1 });
  });
  it('39 widens the "almost there" window to 2 s', () => {
    expect(resolveEffects(levelRegistry.list()[levelRegistry.indexOf(PARADOX)].effects).nearMiss.almostSeconds).toBe(2);
  });
});

describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ======================================================================== 39
  describe('39 · Vũ Trụ Nghịch Lý 99%', () => {
    /** short rhythmic holds (0.6 s on, 0.15 s off) above the thumb zone */
    const walkToEnd = (sim: Sim) => {
      let on = 0;
      let off = 0;
      let down = false;
      sim.until(() => !!sim.d.atEnd || sim.state !== 'playing', 20, () => {
        if (down && (on += 1 / 120) >= 0.6) (sim.up(180, 400), (down = false), (off = 0));
        else if (!down && (off += 1 / 120) >= 0.15) (sim.down(180, 400), (down = true), (on = 0));
      });
      if (down) sim.up(180, 400);
    };
    const pullRope = (sim: Sim, frames: number) => {
      const x = num(sim.d.ropeX);
      const y = num(sim.d.ropeY);
      sim.down(x, y, 2);
      for (let k = 1; k <= frames; k++) {
        sim.move(x, y + (130 * k) / frames, 2);
        sim.step(1 / 120);
      }
      sim.up(x, y + 130, 2);
    };
    it('WIN: rhythmic short holds to the end, then pull the rope gently', () => {
      const sim = new Sim(PARADOX);
      walkToEnd(sim);
      expect(sim.d).toMatchObject({ atEnd: true, fakeHit: true });
      expect(num(sim.d.len)).toBe(100);
      pullRope(sim, 40);
      expectWin(sim, 'real cup');
    });
    it('holding too long stretches the corridor instead of moving the kid', () => {
      const sim = new Sim(PARADOX);
      sim.down(180, 400);
      sim.step(3);
      expect(num(sim.d.len)).toBeGreaterThan(150);
      expect(num(sim.d.pos)).toBeLessThan(13);
    });
    it('the cup halfway is a fake: it springs away and reveals the real one', () => {
      const sim = new Sim(PARADOX);
      sim.until(() => !!sim.d.fakeHit, 15, () => {
        if (!sim.d.walking) sim.down(180, 400);
        else if (num(sim.d.holdT) >= 0.6) sim.up(180, 400);
      });
      expect(num(sim.d.pos)).toBeGreaterThanOrEqual(62);
      expect(sim.d.atEnd).toBe(false);
    });
    it('a yank on the rope, or letting go half-way, sends the cup back up', () => {
      const sim = new Sim(PARADOX);
      walkToEnd(sim);
      pullRope(sim, 2);
      expect(num(sim.d.lowered)).toBe(0);
      const x = num(sim.d.ropeX);
      const y = num(sim.d.ropeY);
      sim.down(x, y, 2);
      for (let k = 1; k <= 20; k++) (sim.move(x, y + k * 3, 2), sim.step(1 / 120));
      expect(num(sim.d.lowered)).toBeGreaterThan(0.4);
      sim.up(x, y + 60, 2);
      expect(num(sim.d.lowered)).toBe(0);
      expect(sim.state).toBe('playing');
    });
    it('LOSE: touching the fake "Thử lại ngay?" button (last 4 s)', () => {
      const sim = new Sim(PARADOX);
      sim.until(() => !!sim.d.trap, 22);
      expect(sim.time).toBeGreaterThanOrEqual(18);
      sim.tap(num(sim.d.trapX), num(sim.d.trapY));
      expect(isNear(expectLose(sim, 'paradox.quit', 'gave up'))).toBe(false); // 4 s left, nowhere near the cup
    });
    it('a finger already resting there when the trap appears does not trigger it', () => {
      const sim = new Sim(PARADOX);
      sim.step(17.5);
      sim.down(180, num(sim.d.trapY), 3);
      sim.step(1);
      expect(sim.d.trap).toBe(true);
      expect(sim.state).toBe('playing');
    });
    it('NEAR: at the end of the corridor but out of time', () => {
      const sim = new Sim(PARADOX);
      walkToEnd(sim);
      sim.step(25);
      expect(isNear(expectLose(sim, 'paradox.slow', 'rope never pulled'))).toBe(true);
    });
    it('NEAR: falling for the trap with < 2 s left', () => {
      const sim = new Sim(PARADOX);
      sim.step(20.4);
      sim.tap(num(sim.d.trapX), num(sim.d.trapY));
      const o = expectLose(sim, 'paradox.quit', 'last seconds');
      expect(o.remaining).toBeLessThan(2);
      expect(isNear(o)).toBe(true);
    });
    it('LOSE: stretched far, out of time', () => {
      const sim = new Sim(PARADOX);
      sim.down(180, 400);
      sim.step(23);
      expect(isNear(expectLose(sim, 'paradox.stretch', 'stretched'))).toBe(false);
    });
  });

  // ======================================================================== 40
  describe('40 · Đêm Chung Kết Của Sự Bình Tĩnh', () => {
    const swipeQuiz = (sim: Sim, dist = 170) => sim.drag(num(sim.d.quizX), num(sim.d.quizY), num(sim.d.quizX) + dist, num(sim.d.quizY) + 4, 10);
    const toClaim = (sim: Sim) => {
      swipeQuiz(sim);
      sim.step(0.4);
      sim.tap(num(sim.d.skipX), num(sim.d.skipY));
      expect(sim.d.stage).toBe('claim');
    };
    const toCrash = (sim: Sim) => {
      toClaim(sim);
      sim.down(num(sim.d.holdX), num(sim.d.holdY));
      sim.until(() => sim.d.stage === 'crash', 4);
      sim.up(num(sim.d.holdX), num(sim.d.holdY));
    };
    it('WIN: swipe the questionnaire away, skip, hold to 100 %, flick the kid through the fake crash', () => {
      const sim = new Sim(FINALE);
      toCrash(sim);
      sim.until(() => !!sim.d.faceShown, 2);
      sim.tap(num(sim.d.faceX), num(sim.d.faceY));
      expectWin(sim, 'the end');
    });
    it('a short drag on the questionnaire snaps it back', () => {
      const sim = new Sim(FINALE);
      swipeQuiz(sim, 60);
      expect(sim.d).toMatchObject({ quizGone: false, quizOff: 0, stage: 'quiz' });
    });
    it('LOSE: answering "CÓ (Ức chế thật)"', () => {
      const sim = new Sim(FINALE);
      sim.tap(num(sim.d.yesX), num(sim.d.yesY));
      expect(isNear(expectLose(sim, 'finale.yes', 'yes'))).toBe(false);
    });
    it('LOSE: answering "KHÔNG (Quá dễ)"', () => {
      const sim = new Sim(FINALE);
      sim.tap(num(sim.d.noX), num(sim.d.noY));
      expect(isNear(expectLose(sim, 'finale.no', 'no'))).toBe(false);
    });
    it('letting go of NHẬN CÚP slowly drains the bar', () => {
      const sim = new Sim(FINALE);
      toClaim(sim);
      sim.down(num(sim.d.holdX), num(sim.d.holdY));
      sim.step(1.5);
      sim.up(num(sim.d.holdX), num(sim.d.holdY));
      const p = num(sim.d.prog);
      sim.step(1);
      expect(num(sim.d.prog)).toBeCloseTo(p - 0.25, 1);
    });
    it('during the first 1.2 s of the crash every tap is ignored ("loading")', () => {
      const sim = new Sim(FINALE);
      toCrash(sim);
      sim.tap(num(sim.d.restartX), num(sim.d.restartY));
      sim.tap(num(sim.d.faceX), num(sim.d.faceY));
      expect(sim.state).toBe('playing');
      expect(sim.d.faceShown).toBe(false);
    });
    it('LOSE + NEAR: pressing "Khởi động lại" on the fake error screen', () => {
      const sim = new Sim(FINALE);
      toCrash(sim);
      sim.until(() => !!sim.d.faceShown, 2);
      sim.tap(num(sim.d.restartX), num(sim.d.restartY));
      expect(isNear(expectLose(sim, 'finale.error', 'restart'))).toBe(true);
    });
    it('NEAR: test 1 passed, the trophy bar over 75 %, then out of time', () => {
      const sim = new Sim(FINALE);
      toClaim(sim);
      sim.step(22.3 - sim.time);
      sim.down(num(sim.d.holdX), num(sim.d.holdY));
      sim.step(4);
      const o = expectLose(sim, 'finale.slow', 'almost');
      expect(o.reason.closeness!).toBeGreaterThanOrEqual(0.9);
      expect(isNear(o)).toBe(true);
    });
    it('a loss before test 1 is passed is never "so close"', () => {
      const sim = new Sim(FINALE);
      sim.step(26);
      const o = expectLose(sim, 'finale.slow', 'stuck on the quiz');
      expect(o.near).toBe(false);
    });
  });
});

describe('reset after a loss ("Thử lại ngay"): back to the very start', () => {
  it.each(SEEDS)('seed %i: 39 — corridor, fake cup, rope, all reset', (seed) => {
    seedRandom(seed);
    const sim = new Sim(PARADOX);
    const fresh = { ...sim.d };
    sim.down(180, 400);
    sim.step(3); // stretched
    sim.up(180, 400);
    sim.step(16);
    sim.tap(num(sim.d.trapX), num(sim.d.trapY));
    sim.settle();
    seedRandom(seed);
    sim.retry();
    expect(sim.d).toEqual(fresh);
    expect(sim.d).toMatchObject({ pos: 0, len: 100, fakeHit: false, atEnd: false, lowered: 0, trap: false });
  });
  it.each(SEEDS)('seed %i: 40 — questionnaire back, bar empty, no crash', (seed) => {
    seedRandom(seed);
    const sim = new Sim(FINALE);
    const fresh = { ...sim.d };
    const s = sim;
    s.drag(num(s.d.quizX), num(s.d.quizY), num(s.d.quizX) + 170, num(s.d.quizY), 10);
    s.step(0.4);
    s.tap(num(s.d.skipX), num(s.d.skipY));
    s.down(num(s.d.holdX), num(s.d.holdY)); // still held when the attempt ends
    s.until(() => s.d.stage === 'crash', 4);
    s.until(() => !!s.d.faceShown, 2);
    s.tap(num(s.d.restartX), num(s.d.restartY), 2);
    s.settle();
    seedRandom(seed);
    s.retry();
    expect(s.d).toEqual(fresh);
    expect(s.d).toMatchObject({ stage: 'quiz', quizGone: false, prog: 0, holding: false, crashT: 0 });
  });
});
