/**
 * BOSS — pack level 21 = folder 38 "Bài Kiểm Tra Tổng Hợp Không Báo Trước" (20 s, 4 phases).
 * Phase transitions, win, every way to lose per phase, near miss (phase 4 / < 1.5 s left),
 * hint tiers and a full reset back to phase 1. Every gameplay scenario on 5 RNG seeds.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resolveEffects } from '../src/config/effects';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { hintFor } from '../src/systems/ExcuseSystem';
import { judgeLoss, NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { BOSS, seedRandom, setMultiTouch, Sim, type Outcome, expectFeedback } from './harness';
import { fitsLoss } from '../src/systems/ExcuseSelector';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);
type Lose = Extract<Outcome, { kind: 'lose' }>;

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

// ---------------------------------------------------------------- how a good player beats each phase
/** P1: the lever wants a sideways swipe (→). */
const passP1 = (sim: Sim) => sim.drag(num(sim.d.doorX) - 60, num(sim.d.doorY), num(sim.d.doorX) + 60, num(sim.d.doorY) + 5, 8);
/** P2: tap the [X] while it is an X. */
const passP2 = (sim: Sim) => {
  sim.until(() => sim.d.xState === 'x', 2);
  sim.tap(num(sim.d.xX), num(sim.d.xY));
};
/** P3: walk only while the eyes are open (stop when they droop). */
const p3Walker = (sim: Sim) => {
  let holding = false;
  return () => {
    if (sim.d.phase !== 3) return;
    const go = sim.d.eye === 'open';
    if (go && !holding) (sim.down(180, 600), (holding = true));
    if (!go && holding) (sim.up(180, 600), (holding = false));
  };
};
const passP3 = (sim: Sim) => {
  const walk = p3Walker(sim);
  sim.until(() => sim.d.phase !== 3 || sim.state !== 'playing', 5.5, walk);
  sim.up(180, 600);
};
/** P4: wait until "NỘP BÀI" is back and stable. */
const passP4 = (sim: Sim) => {
  sim.until(() => sim.d.label === 'stable', 5);
  sim.tap(num(sim.d.btnX), num(sim.d.btnY));
};
const toPhase = (sim: Sim, n: number) => {
  if (n > 1) passP1(sim);
  if (n > 2) passP2(sim);
  if (n > 3) passP3(sim);
  expect(sim.d.phase).toBe(n);
};

beforeEach(() => setMultiTouch(5));

describe('boss: registration & data', () => {
  it('is pack level 21 = folder 38, 20 s, mixed, with a 1.5 s "almost there" window', () => {
    const def = levelRegistry.list()[levelRegistry.indexOf(BOSS)];
    expect(def.id).toBe(BOSS);
    expect(levelRegistry.indexOf(BOSS)).toBe(37);
    expect(def.timeLimit).toBe(20);
    expect(resolveEffects(def.effects).nearMiss.almostSeconds).toBe(1.5);
  });
  it('hints get clearer with more fails (3 / 6 / 10 fails → 3 different lines)', () => {
    const hints = levelRegistry.list()[levelRegistry.indexOf(BOSS)].strings.vi.hints;
    const shown = [0, 3, 6, 10].map((f) => hintFor(hints, f));
    expect(shown[0]).toBeNull();
    expect(new Set(shown.slice(1)).size).toBe(3);
  });
  it('any loss with < 1.5 s left offers "Gỡ gạc ngay" on this level (the other levels keep 1 s)', () => {
    const cfg = resolveEffects(levelRegistry.list()[levelRegistry.indexOf(BOSS)].effects).nearMiss;
    expect(judgeLoss({ closeness: 0.2, timedOut: false, remaining: 1.3, limit: 20, cfg }).nearHook).not.toBeNull();
    const normal = resolveEffects(undefined).nearMiss;
    expect(judgeLoss({ closeness: 0.2, timedOut: false, remaining: 1.3, limit: 20, cfg: normal }).nearHook).toBeNull();
  });
});

describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  describe('phase transitions', () => {
    it('P1 → P2 → P3 → P4 in order, each announced (flash) with a fresh 5 s budget', () => {
      const sim = new Sim(BOSS);
      expect(sim.d).toMatchObject({ phase: 1, flashing: true });
      sim.step(0.6);
      expect(sim.d.flashing).toBe(false);
      for (const [n, pass] of [[2, passP1], [3, passP2], [4, passP3]] as const) {
        pass(sim);
        expect(sim.d.phase, `after phase ${n - 1}`).toBe(n);
        expect(sim.d.flashing).toBe(true);
        expect(num(sim.d.budget)).toBeGreaterThan(4.9);
      }
    });
    it('WIN: all four phases cleared before 20 s', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 4);
      passP4(sim);
      sim.settle(1);
      expect(sim.outcome?.kind).toBe('win');
      expect(sim.time).toBeLessThan(20);
    });
    it('WIN even when every phase is cleared at the last moment (the total never exceeds 20 s)', () => {
      const sim = new Sim(BOSS);
      sim.step(4.5);
      passP1(sim);
      sim.step(4.3);
      passP2(sim);
      passP3(sim);
      sim.until(() => num(sim.d.budget) < 0.5, 5);
      passP4(sim);
      sim.settle(1);
      expect(sim.outcome?.kind, JSON.stringify(sim.d)).toBe('win');
      expect(sim.time).toBeLessThanOrEqual(20);
    });
  });

  describe('P1 · Cánh Cửa Đảo Chiều', () => {
    it('pulling straight (the PULL sign) jams the door: inputs frozen, still playing', () => {
      const sim = new Sim(BOSS);
      sim.drag(num(sim.d.doorX), num(sim.d.doorY) - 40, num(sim.d.doorX), num(sim.d.doorY) + 40, 6);
      expect(sim.d).toMatchObject({ jams: 1, locked: true, phase: 1 });
      passP1(sim); // during the jam even the right swipe is ignored
      expect(sim.d.phase).toBe(1);
      sim.step(0.7);
      passP1(sim);
      expect(sim.d.phase).toBe(2);
    });
    it('LOSE: a second wrong-way swipe (←)', () => {
      const sim = new Sim(BOSS);
      sim.drag(num(sim.d.doorX), num(sim.d.doorY) - 40, num(sim.d.doorX), num(sim.d.doorY) + 40, 6);
      sim.step(0.7);
      sim.drag(num(sim.d.doorX) + 60, num(sim.d.doorY), num(sim.d.doorX) - 60, num(sim.d.doorY), 6);
      expect(isNear(expectLose(sim, 'gauntlet.p1.wrongway', 'wrong way twice'))).toBe(false);
    });
    it('LOSE: phase 1 budget runs out', () => {
      const sim = new Sim(BOSS);
      sim.step(5.2);
      expectLose(sim, 'gauntlet.p1.late', 'late');
      expect(sim.time).toBeCloseTo(5, 1);
    });
  });

  describe('P2 · Nút Đóng & Độ Trễ', () => {
    it('the [X] flips into "+" after 0.6 s and back', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      expect(sim.d.xState).toBe('x');
      sim.step(0.65);
      expect(sim.d.xState).toBe('plus');
      sim.step(0.6);
      expect(sim.d.xState).toBe('x');
    });
    it('the small "skip" line is always a valid way out', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      sim.tap(num(sim.d.skipX), num(sim.d.skipY));
      expect(sim.d.phase).toBe(3);
    });
    it('LOSE: tapping the [X] after it turned into "+"', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      sim.until(() => sim.d.xState === 'plus', 2);
      sim.tap(num(sim.d.xX), num(sim.d.xY));
      expectLose(sim, 'gauntlet.p2.plus', 'plus');
    });
    it('[ĐỒNG Ý] early = +3 s of lecture eaten from the budget (inputs frozen), not yet a loss', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      sim.tap(num(sim.d.agreeX), num(sim.d.agreeY));
      expect(sim.d).toMatchObject({ agreed: true, locked: true });
      expect(num(sim.d.budget)).toBeLessThan(2.1);
      expect(sim.state).toBe('playing');
      sim.tap(num(sim.d.skipX), num(sim.d.skipY)); // frozen: ignored
      expect(sim.d.phase).toBe(2);
    });
    it('LOSE: [ĐỒNG Ý] once the lecture no longer fits in the budget', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      sim.step(2.2);
      sim.tap(num(sim.d.agreeX), num(sim.d.agreeY));
      expectLose(sim, 'gauntlet.p2.agree', 'lecture');
    });
    it('LOSE: never closing it (too late for the [X])', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 2);
      sim.step(5.2);
      expectLose(sim, 'gauntlet.p2.late', 'late');
    });
  });

  describe('P3 · Ánh Mắt Xuyên Tường (reversed rule)', () => {
    it('walking while the eyes are OPEN is allowed', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 3);
      expect(sim.d.eye).toBe('open');
      sim.down(180, 600);
      sim.step(0.8);
      expect(num(sim.d.walked)).toBeGreaterThan(0.7);
      expect(sim.state).toBe('playing');
    });
    it('LOSE: walking on while the eyes are SHUT (he is listening)', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 3);
      sim.down(180, 600);
      sim.until(() => sim.state !== 'playing' || sim.d.phase !== 3, 5);
      if (sim.d.phase === 4) return; // this seed's first open window was long enough to cross: nothing to judge
      expectLose(sim, 'gauntlet.p3.caught', 'caught');
    });
    it('LOSE: freezing 2.5 s → sneeze', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 3);
      sim.step(2.6);
      expectLose(sim, 'gauntlet.p3.sneeze', 'sneeze');
    });
  });

  describe('P4 · Nút Chốt 99.9%', () => {
    it('99 % → "HỦY NỘP BÀI" for 0.8 s → "NỘP BÀI" stable; taps while loading are ignored', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 4);
      sim.tap(num(sim.d.btnX), num(sim.d.btnY));
      expect(sim.state).toBe('playing');
      sim.until(() => sim.d.label === 'cancel', 3);
      expect(num(sim.d.prog)).toBeCloseTo(0.99, 2);
      sim.until(() => sim.d.label === 'stable', 1);
      expect(sim.d.label).toBe('stable');
    });
    it('LOSE + NEAR: tapping while it says "HỦY NỘP BÀI"', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 4);
      sim.until(() => sim.d.label === 'cancel', 3);
      sim.tap(num(sim.d.btnX), num(sim.d.btnY));
      expect(isNear(expectLose(sim, 'gauntlet.p4.cancel', 'cancel'))).toBe(true);
    });
    it('LOSE + NEAR: never submitting (phase 4 runs out)', () => {
      const sim = new Sim(BOSS);
      toPhase(sim, 4);
      sim.step(5.2);
      expect(isNear(expectLose(sim, 'gauntlet.p4.late', 'late'))).toBe(true);
    });
    it('NEAR at the very end of the clock: a slow run whose phase 4 runs out right before 20 s', () => {
      // (with 5 s per phase, a loss in the last 1.5 s of the exam can only happen in phase 4,
      // so the "< 1.5 s left" rule and the "phase 4" rule coincide — both say "so close")
      const sim = new Sim(BOSS);
      sim.step(4.6);
      passP1(sim);
      sim.step(3.6);
      passP2(sim);
      passP3(sim);
      const p4Start = sim.time;
      sim.step(5.2);
      const o = expectLose(sim, 'gauntlet.p4.late', 'ran out at the end');
      expect(o.remaining).toBeCloseTo(20 - (p4Start + 5), 1);
      expect(isNear(o)).toBe(true);
    });
  });

  it('losses in phases 1–3 are not "so close" (no slow-mo, no hook)', () => {
    const sim = new Sim(BOSS);
    toPhase(sim, 3);
    sim.step(2.6);
    const o = expectLose(sim, 'gauntlet.p3.sneeze', 'sneeze');
    expect(o.near).toBe(false);
    expect(o.nearHook).toBeNull();
  });
});

describe('reset: "Thử lại ngay" always restarts the whole exam at phase 1', () => {
  it.each(SEEDS)('seed %i: lose in phase 4, retry → phase 1 with every counter at its start', (seed) => {
    seedRandom(seed);
    const sim = new Sim(BOSS);
    const fresh = { ...sim.d };
    sim.drag(num(sim.d.doorX), num(sim.d.doorY) - 40, num(sim.d.doorX), num(sim.d.doorY) + 40, 6); // a jam
    sim.step(0.7);
    passP1(sim);
    sim.tap(num(sim.d.agreeX), num(sim.d.agreeY)); // agreed + lecture
    sim.step(0.9);
    passP2(sim);
    sim.down(180, 600); // a finger still held from phase 3 …
    passP3(sim);
    sim.until(() => sim.d.label === 'cancel', 4);
    sim.tap(num(sim.d.btnX), num(sim.d.btnY));
    sim.settle();
    expect(sim.state).toBe('fail_excuse');
    seedRandom(seed);
    sim.retry();
    expect(sim.d).toEqual(fresh);
    expect(sim.d).toMatchObject({ phase: 1, jams: 0, agreed: false, walked: 0, prog: 0, label: 'running', locked: false });
    // … and the held finger does not walk anyone in the new attempt
    sim.step(1);
    expect(sim.d.phase).toBe(1);
  });
});
