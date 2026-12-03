/**
 * Mini-boss (51 "Bác Bảo Vệ Gác Cổng") fair-rage tuning on a portrait phone:
 *   - phase rhythm: a 1.1 s banner (with the phase's rule) before each phase, the budget waits, every per-phase state
 *     starts clean; no un-reactable flip under the finger (GRACE), no double-tap accident (LOCK)
 *   - hit-boxes: swatches on screen, big, with a dead zone between them; every button in the thumb zone; the P2 bait
 *     well away from the hold button
 *   - near misses: late losses are near (+ "Gỡ gạc ngay"), the excuse comes from the level / near_miss / multi_phase_boss
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { isBankExcuse } from '../src/data/excuseBank';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { H, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

/** the virtual stage is always 360 wide (LevelContext.W) */
const W = 360;

const ID = '51-gate-guard';
const num = (v: unknown) => Number(v);
const xy = (v: unknown) => String(v).split(',').map(Number) as [number, number];
type Lose = Extract<Outcome, { kind: 'lose' }>;
const def = () => levelRegistry.list().find((d) => d.id === ID)!;
const T = () => def().tune as Record<string, number>;

const pastFlash = (sim: Sim) => sim.until(() => num(sim.d.flash) === 0, 2);
const sw = (sim: Sim, i: number) => sim.tap(...xy(sim.d[`s${i}`]));
const answer = (sim: Sim) => {
  sim.until(() => num(sim.d.lock) === 0, 1);
  sw(sim, num(sim.d.word));
};
const toP2 = (sim: Sim) => {
  pastFlash(sim);
  for (let k = 0; k < 3; k++) answer(sim);
};
const toP3 = (sim: Sim) => {
  toP2(sim);
  pastFlash(sim);
  sim.down(num(sim.d.signX), num(sim.d.signY));
  sim.until(() => num(sim.d.phase) === 2, 4);
  sim.up(num(sim.d.signX), num(sim.d.signY));
  pastFlash(sim);
};
const run = (sim: Sim) => sim.tap(num(sim.d.runX), num(sim.d.runY));
const lost = (sim: Sim) => {
  sim.settle(1.2);
  expect(sim.outcome?.kind).toBe('lose');
  return sim.outcome as Lose;
};

beforeEach(() => setMultiTouch(5));

describe('tuning values (balance.ts is the source of truth)', () => {
  it('banner 1.1 s, grace 0.15 s, lock 0.2 s, 92 px swatches 22 px apart, slop ≤ half the gap', () => {
    const t = T();
    expect(t.FLASH).toBe(1.1);
    expect(t.GRACE).toBe(0.15);
    expect(t.LOCK).toBe(0.2);
    expect(t.SW_SIZE).toBeGreaterThanOrEqual(88);
    expect(t.SW_GAP).toBeGreaterThanOrEqual(20);
    expect(t.SLOP * 2).toBeLessThan(t.SW_GAP); // a real dead zone between two answers
    expect(t.LOCK).toBeGreaterThan(t.GRACE); // the grace can never turn a double-tap into a 2nd run
    expect(t.B1 + t.B2 + t.B3).toBeLessThanOrEqual(def().timeLimit);
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ------------------------------------------------------------------ rhythm
  describe('phase rhythm', () => {
    it('every phase opens with a full banner; its budget only starts after it; taps meanwhile are ignored', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.flash)).toBeCloseTo(1.1, 1);
      sim.step(0.6);
      sw(sim, num(sim.d.word));
      expect([num(sim.d.answers), num(sim.d.phaseT), sim.state]).toEqual([0, 0, 'playing']);
      toP2(sim);
      expect(num(sim.d.phase)).toBe(1);
      expect(num(sim.d.flash)).toBeCloseTo(1.1, 1);
      sim.step(0.5);
      expect(num(sim.d.phaseT)).toBe(0);
    });
    it('entering phase 3 starts clean: barrier down, no lock, no leftover run', () => {
      const sim = new Sim(ID);
      toP3(sim);
      expect([sim.d.arm, num(sim.d.lift), num(sim.d.lock), num(sim.d.runs)]).toEqual(['down', 0, 0, 0]);
    });
  });

  // ------------------------------------------------------------------ no un-reactable flips
  describe('fair at the moment of a change', () => {
    it('P1: a tap that lands as the word changes still counts for the word you saw (grace)', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      sim.until(() => num(sim.d.prevWord) >= 0 && num(sim.d.wordT) < 0.03, 4);
      const seen = num(sim.d.prevWord);
      sw(sim, seen);
      expect([num(sim.d.answers), sim.state]).toEqual([1, 'playing']);
    });
    it('P1: after the grace, the old word is wrong again (the rule still bites)', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      sim.until(() => num(sim.d.prevWord) >= 0 && num(sim.d.prevWord) !== num(sim.d.word) && num(sim.d.wordT) > 0.25, 6);
      sw(sim, num(sim.d.prevWord));
      expect(lost(sim).reason.tag).toBe('guard.p1.wrong');
    });
    it('P1: a double-tap right after a right answer does nothing (lock)', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      answer(sim);
      for (let i = 0; i < 3; i++) sw(sim, i); // all three, at once
      expect([num(sim.d.answers), sim.state]).toEqual([1, 'playing']);
    });
    it('P3: a run tapped as the barrier just starts dropping still counts (grace)', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.until(() => sim.d.arm === 'falling' && num(sim.d.armT) > 0 && num(sim.d.armT) < 0.08, 6);
      run(sim);
      expect([num(sim.d.runs), sim.state]).toEqual([1, 'playing']);
    });
    it('P3: a double-tap after a run never hits the barrier (lock)', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.until(() => sim.d.arm === 'up', 5);
      run(sim);
      run(sim);
      sim.step(0.05);
      run(sim);
      expect([num(sim.d.runs), sim.state]).toEqual([1, 'playing']);
    });
  });

  // ------------------------------------------------------------------ hit-boxes
  describe('hit-boxes & thumb zone', () => {
    it('swatches fully on screen, centred, in the lower half', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.swLeft)).toBeGreaterThanOrEqual(16);
      expect(num(sim.d.swRight)).toBeLessThanOrEqual(W - 16);
      expect(num(sim.d.swLeft) + num(sim.d.swRight)).toBe(W); // centred
      for (let i = 0; i < 3; i++) expect(xy(sim.d[`s${i}`])[1], `s${i}`).toBeGreaterThan(H * 0.55);
      expect(num(sim.d.signY)).toBeGreaterThan(H * 0.55);
      expect(num(sim.d.runY)).toBeGreaterThan(H * 0.55);
    });
    it('a tap in the gap between two swatches answers nothing (and loses nothing)', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      const [x0, y] = xy(sim.d.s0);
      const [x1] = xy(sim.d.s1);
      sim.tap((x0 + x1) / 2, y);
      expect([num(sim.d.answers), sim.state]).toEqual([0, 'playing']);
    });
    it('the P2 bait sits ≥ 90 px above the hold button', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.signTop) - num(sim.d.sorryBottom)).toBeGreaterThanOrEqual(90);
    });
    it('P2: lifting the finger outside the button, or a system release, never leaves it "held"', () => {
      const sim = new Sim(ID);
      toP2(sim);
      pastFlash(sim);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.step(0.5);
      sim.move(20, 60);
      sim.up(20, 60);
      sim.step(0.2);
      expect([num(sim.d.sign), sim.state]).toEqual([0, 'playing']);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.step(0.5);
      sim.input.release();
      sim.step(0.2);
      expect([num(sim.d.sign), sim.state]).toEqual([0, 'playing']);
    });
  });

  // ------------------------------------------------------------------ near misses
  describe('near misses at the end', () => {
    const okExcuse = (o: Lose) =>
      o.excuse.tag.startsWith('guard') || (isBankExcuse(o.excuse) && o.excuse.tags.some((t) => t === 'near_miss' || t === 'multi_phase_boss'));
    it('P3 bonk → near (+ "Gỡ gạc ngay"), excuse from the level / near_miss / multi_phase_boss', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.until(() => sim.d.arm === 'down', 3);
      sim.step(0.2);
      run(sim);
      const o = lost(sim);
      expect(o.reason.tag).toBe('guard.p3.bonk');
      expect(o.reason.closeness!).toBeGreaterThanOrEqual(0.9);
      expect(o.near).toBe(true);
      expect(o.nearHook!).toBeGreaterThanOrEqual(NEAR_HOOK_AT);
      expect(okExcuse(o), `${o.excuse.tag}: ${o.excuse.vi}`).toBe(true);
    });
    it('P2 bait after the shout → near; P1 mistakes are NOT near (early in the boss)', () => {
      const sim = new Sim(ID);
      toP2(sim);
      pastFlash(sim);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.until(() => !!sim.d.shouted, 3);
      sim.tap(num(sim.d.sorryX), num(sim.d.sorryY), 2);
      const o = lost(sim);
      expect([o.reason.tag, o.near]).toEqual(['guard.p2.bait', true]);
      expect(okExcuse(o)).toBe(true);
      const early = new Sim(ID);
      pastFlash(early);
      sw(early, num(early.d.ink));
      expect(lost(early).near).toBe(false);
    });
    it('"Thử lại ngay" after a late loss: back to phase 1 with a clean slate, at once', () => {
      const sim = new Sim(ID);
      const fresh = { ...sim.d };
      toP3(sim);
      sim.until(() => sim.d.arm === 'down', 3);
      sim.step(0.2);
      run(sim);
      lost(sim);
      seedRandom(seed);
      sim.retry();
      expect(sim.state).toBe('playing');
      expect({ ...sim.d, s0: 0, s1: 0, s2: 0 }).toEqual({ ...fresh, s0: 0, s1: 0, s2: 0 });
    });
  });
});
