/**
 * Extra pack "Đời Thường" (levels 41–45, after the grand finale): every level can be WON, LOST plainly,
 * LOST as a NEAR MISS (near + "Gỡ gạc ngay" hook), and times out; each one's trick behaves as designed.
 * Same harness and rules as the other gameplay tests; every scenario on 5 seeds. Registration, balance,
 * excuses, hints / pity lines and the no-leak restart are in tests/registry.test.ts.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { hintFor } from '../src/systems/ExcuseSystem';
import { lossContexts } from '../src/systems/ExcuseSelector';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { fitsLoss } from '../src/systems/ExcuseSelector';
import { EXTRA, expectFeedback, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);
type Lose = Extract<Outcome, { kind: 'lose' }>;

function expectWin(sim: Sim, what: string) {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, t=${sim.time.toFixed(2)}, ${JSON.stringify(sim.d)})`).toBe('win');
  expectFeedback(sim);
}
function expectLose(sim: Sim, tag: string | RegExp, what: string): Lose {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, ${JSON.stringify(sim.d)})`).toBe('lose');
  const o = sim.outcome as Lose;
  if (typeof tag === 'string') expect(o.reason.tag).toBe(tag);
  else expect(o.reason.tag).toMatch(tag);
  expect(fitsLoss(o.excuse, o.reason.tag, o.near), `excuse ${o.excuse.tag} for ${o.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return o;
}
const isNear = (o: { near: boolean; nearHook: number | null }) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;
const notNear = (o: { near: boolean }) => !o.near;

beforeEach(() => setMultiTouch(5));

describe('the extra pack as a whole', () => {
  it('the levels after the grand finale (41–64), 14–30 s each, 3 hints each', () => {
    expect(levelRegistry.ids().slice(40)).toEqual([...EXTRA]);
    for (const id of EXTRA) {
      const d = levelRegistry.list().find((x) => x.id === id)!;
      expect(d.timeLimit, id).toBeGreaterThanOrEqual(14);
      expect(d.timeLimit, id).toBeLessThanOrEqual(30);
      expect(d.strings.vi.hints, id).toHaveLength(3);
      expect(d.strings.en.hints, id).toHaveLength(3);
    }
  });
  it('hints unlock with the fail count (3 / 6 / 10 fails), vaguer → clearer, never before 3 fails', () => {
    for (const id of EXTRA) {
      const h = levelRegistry.list().find((x) => x.id === id)!.strings.vi.hints;
      expect(hintFor(h, 0), id).toBeNull();
      expect(hintFor(h, 2), id).toBeNull();
      expect(hintFor(h, 3), id).toBe(h[0]);
      expect(hintFor(h, 6), id).toBe(h[1]);
      expect(hintFor(h, 10), id).toBe(h[2]);
      expect(hintFor(h, 40), id).toBe(h[2]);
    }
  });
  it('loss tags pick the right excuse contexts: decoys are "fooled" bait traps, the rest has its own context', () => {
    for (const t of ['wake.snooze', 'lift.bonk', 'order.panic', 'order.overpay']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toEqual(expect.arrayContaining(['reverse_input', 'bait_trap']));
    }
    expect(lossContexts('line.bump')).toContain('caught_sneak');
    expect(lossContexts('line.cut')).toContain('caught_sneak');
    expect(lossContexts('sign.smudge')).toContain('physics_fail');
    for (const t of ['wake.late', 'line.slow', 'lift.late', 'lift.slow', 'sign.slow', 'order.slow']) expect(lossContexts(t), t).toContain('timeout_near_miss');
    // the timing levels (41, 43) feed the timing_rhythm excuse group
    expect(lossContexts('time.out', false, { id: '41-alarm-swap', mechanic: 'timing' })).toContain('timing_rhythm');
  });
});

describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ------------------------------------------------------------------ 41
  describe('41 · Báo Thức Đổi Giờ', () => {
    const offAt = (sim: Sim) => [num(sim.d.offX), num(sim.d.offY)] as const;
    it('WIN: a quick tap on "Tắt" right after a swap', () => {
      const sim = new Sim('41-alarm-swap');
      sim.until(() => num(sim.d.swaps) >= 1 && num(sim.d.sinceSwap) < 0.05, 4);
      sim.tap(...offAt(sim));
      expectWin(sim, 'alarm off');
    });
    it('touching only counts on release; lifting outside both buttons does nothing', () => {
      const sim = new Sim('41-alarm-swap');
      sim.step(0.2);
      sim.down(...offAt(sim));
      sim.step(0.1);
      expect(sim.state).toBe('playing');
      sim.up(180, 120);
      sim.step(0.3);
      expect(sim.state).toBe('playing');
    });
    it('LOSE + NEAR: pressing "Tắt" right before a swap → lifting on "Báo lại"', () => {
      const sim = new Sim('41-alarm-swap');
      sim.until(() => num(sim.d.toSwap) < 0.15, 4);
      const [x, y] = offAt(sim);
      sim.down(x, y);
      sim.until(() => num(sim.d.sinceSwap) < 0.2 && num(sim.d.sinceSwap) > 0.05, 1);
      sim.up(x, y);
      expect(isNear(expectLose(sim, 'wake.snooze', 'swapped under the finger'))).toBe(true);
    });
    it('LOSE: a calm tap straight on "Báo lại" (plain loss)', () => {
      const sim = new Sim('41-alarm-swap');
      sim.until(() => num(sim.d.swaps) >= 1 && num(sim.d.sinceSwap) < 0.05, 4);
      sim.tap(num(sim.d.snoozeX), num(sim.d.snoozeY));
      expect(notNear(expectLose(sim, 'wake.snooze', 'snoozed'))).toBe(true);
    });
    it('LOSE: the alarm rings out', () => {
      const sim = new Sim('41-alarm-swap');
      sim.step(15.2);
      expect(notNear(expectLose(sim, 'wake.late', 'rang out'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 42
  describe('42 · Xếp Hàng Nhường Chỗ', () => {
    /** a careful player: steps up when there is room and the man is not looking back */
    const careful = (sim: Sim) => () => {
      if (sim.d.state !== 'look' && sim.d.state !== 'back' && num(sim.d.gap) >= 1) sim.tap(180, 400);
    };
    it('WIN: follow him, freeze when he looks back', () => {
      const sim = new Sim('42-queue-gap');
      sim.until(() => sim.state !== 'playing', 20, careful(sim));
      expectWin(sim, 'at the counter');
      expect(num(sim.d.looks)).toBe(2); // both look-backs happened on the way
    });
    it('tapping with no room is a harmless shuffle; standing right behind him when he backs up just pushes you back', () => {
      const sim = new Sim('42-queue-gap');
      sim.tap(180, 400);
      expect(num(sim.d.me)).toBe(0);
      sim.until(() => sim.d.state === 'back', 8, careful(sim));
      expect(sim.state).toBe('playing');
      expect(num(sim.d.me)).toBeLessThan(num(sim.d.man));
    });
    it('LOSE + NEAR: bumping into him at the second look-back, one or two steps from the counter', () => {
      const sim = new Sim('42-queue-gap');
      sim.until(() => num(sim.d.looks) === 2 && sim.d.state === 'look', 14, careful(sim));
      expect(sim.d.state).toBe('look');
      const me = num(sim.d.me);
      sim.tap(180, 400);
      const o = expectLose(sim, 'line.bump', 'bump');
      expect(o.reason.closeness).toBeCloseTo(Math.min(0.97, 0.55 + (0.45 * me) / 5), 5);
      // he looks back one step from the counter: whoever kept up with him is right there → a real near miss
      expect(me).toBeGreaterThanOrEqual(4);
      expect(isNear(o)).toBe(true);
    });
    it('LOSE: bumping at the first look-back, early in the line (plain loss)', () => {
      const sim = new Sim('42-queue-gap');
      sim.until(() => sim.d.state === 'look', 8, careful(sim));
      expect(num(sim.d.looks)).toBe(1);
      sim.tap(180, 400);
      expect(notNear(expectLose(sim, 'line.bump', 'early bump'))).toBe(true);
    });
    it('LOSE: leaving a 2-spot gap → someone cuts in', () => {
      const sim = new Sim('42-queue-gap');
      sim.step(8);
      expectLose(sim, 'line.cut', 'cut in');
    });
  });

  // ------------------------------------------------------------------ 43
  describe('43 · Thang Máy Kiên Nhẫn', () => {
    const enter = (sim: Sim) => sim.tap(num(sim.d.enterX), num(sim.d.enterY));
    it('WIN: ignore the fake "ting", step in when the doors are open', () => {
      const sim = new Sim('43-lift-wait');
      sim.until(() => num(sim.d.open) >= 0.8, 14);
      enter(sim);
      expectWin(sim, 'stepped in');
    });
    it('two fake arrivals happen on the way down (the display glitches, the doors stay shut)', () => {
      const sim = new Sim('43-lift-wait');
      let fakes = 0;
      let was = false;
      sim.until(() => sim.d.door !== 'moving', 14, () => {
        const f = !!sim.d.fake;
        if (f && !was) {
          fakes++;
          expect(num(sim.d.open)).toBe(0);
        }
        was = f;
      });
      expect(fakes).toBe(2);
    });
    it('LOSE: falling for a fake "G" far up → bonk (plain loss)', () => {
      const sim = new Sim('43-lift-wait');
      sim.until(() => !!sim.d.fake, 10);
      enter(sim);
      expect(notNear(expectLose(sim, 'lift.bonk', 'fake ting'))).toBe(true);
    });
    it('LOSE + NEAR: stepping in while the doors are still opening', () => {
      const sim = new Sim('43-lift-wait');
      sim.until(() => sim.d.door === 'opening' && num(sim.d.open) < 0.4, 14);
      enter(sim);
      expect(isNear(expectLose(sim, 'lift.bonk', 'too eager'))).toBe(true);
    });
    it('LOSE + NEAR: the doors close before you step in', () => {
      const sim = new Sim('43-lift-wait');
      sim.step(16);
      expect(isNear(expectLose(sim, 'lift.late', 'missed it'))).toBe(true);
    });
    it('the blinking call button only makes the lift overshoot', () => {
      const sim = new Sim('43-lift-wait');
      sim.step(0.5);
      const f0 = num(sim.d.floor);
      sim.tap(num(sim.d.callX), num(sim.d.callY));
      sim.tap(num(sim.d.callX), num(sim.d.callY));
      expect(num(sim.d.floor)).toBe(f0 + 2);
      expect(num(sim.d.calls)).toBe(2);
      expect(sim.state).toBe('playing');
    });
  });

  // ------------------------------------------------------------------ 44
  describe('44 · Ký Tên Nhanh Tay', () => {
    const path = (sim: Sim) => String(sim.d.path).split(';').map((s) => s.split(',').map(Number) as [number, number]);
    /** drag smoothly from a to b, letting the game run between moves */
    const glide = (sim: Sim, a: [number, number], b: [number, number], n = 16) => {
      for (let i = 1; i <= n; i++) {
        sim.move(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
        sim.step(1 / 60);
        if (sim.state !== 'playing') return;
      }
    };
    const signUpTo = (sim: Sim, lastIndex: number) => {
      const p = path(sim);
      sim.down(...p[0]);
      for (let i = 1; i <= lastIndex; i++) glide(sim, p[i - 1], p[i]);
    };
    it('WIN: follow the dots, then chase the ✗ box to where it slid', () => {
      const sim = new Sim('44-quick-sign');
      signUpTo(sim, 4); // ~80 %: the box starts sliding
      expect(num(sim.d.shift)).toBeGreaterThanOrEqual(0);
      sim.step(0.6); // let it finish sliding
      const p = path(sim);
      expect(p.at(-1)!.join(',')).toBe(String(sim.d.endTo));
      glide(sim, p[4], p[5], 24);
      expectWin(sim, 'signed');
    });
    it('lifting the finger midway voids the signature (start again, no loss)', () => {
      const sim = new Sim('44-quick-sign');
      signUpTo(sim, 2);
      expect(num(sim.d.prog)).toBeGreaterThan(0.2);
      const p = path(sim);
      sim.up(...p[2]);
      expect(num(sim.d.prog)).toBe(0);
      expect(num(sim.d.voids)).toBe(1);
      expect(sim.state).toBe('playing');
    });
    it('a touch away from the ● start dot does not start signing', () => {
      const sim = new Sim('44-quick-sign');
      sim.down(180, 200);
      expect(sim.d.holding).toBe(false);
    });
    it('LOSE + NEAR: almost done, then the finger slips far off the line', () => {
      const sim = new Sim('44-quick-sign');
      signUpTo(sim, 4);
      sim.step(0.6);
      const p = path(sim);
      glide(sim, p[4], [p[4][0] + (p[5][0] - p[4][0]) * 0.6, p[4][1] + (p[5][1] - p[4][1]) * 0.6], 10);
      expect(num(sim.d.prog)).toBeGreaterThan(0.85);
      sim.move(p[5][0] - 40, p[5][1] + 140);
      expect(isNear(expectLose(sim, 'sign.smudge', 'slipped at the end'))).toBe(true);
    });
    it('LOSE: scribbling off the line right away (plain loss)', () => {
      const sim = new Sim('44-quick-sign');
      const p = path(sim);
      sim.down(...p[0]);
      sim.move(p[0][0] + 10, p[0][1] + 160);
      expect(notNear(expectLose(sim, 'sign.smudge', 'scribble'))).toBe(true);
    });
    it('LOSE: never signing → too slow', () => {
      const sim = new Sim('44-quick-sign');
      sim.step(15.2);
      expect(notNear(expectLose(sim, 'sign.slow', 'never signed'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 45
  describe('45 · Chốt Đơn Phút Cuối', () => {
    const tap = (sim: Sim) => sim.tap(num(sim.d.btnX), num(sim.d.btnY));
    it('WIN: tap right as it turns green', () => {
      const sim = new Sim('45-flash-checkout');
      sim.until(() => sim.d.state === 'green' && num(sim.d.stateT) < 0.05 && sim.time > 4, 10);
      tap(sim);
      expectWin(sim, 'ordered');
    });
    it('"Sắp mở bán": tapping too early does nothing (no loss)', () => {
      const sim = new Sim('45-flash-checkout');
      sim.step(0.5);
      tap(sim);
      tap(sim);
      expect(sim.state).toBe('playing');
      expect(num(sim.d.shakes)).toBe(2);
    });
    it('LOSE + NEAR: "bấm vội" — the green just turned into a fake warning', () => {
      const sim = new Sim('45-flash-checkout');
      sim.until(() => (sim.d.state === 'red' || sim.d.state === 'yellow') && num(sim.d.stateT) < 0.1, 10);
      tap(sim);
      expect(isNear(expectLose(sim, /^order\.(panic|overpay)$/, 'rushed into a fake'))).toBe(true);
    });
    it('LOSE: tapping a fake warning in the middle of it (plain loss)', () => {
      const sim = new Sim('45-flash-checkout');
      sim.until(() => (sim.d.state === 'red' || sim.d.state === 'yellow') && num(sim.d.stateT) > 0.32, 10);
      tap(sim);
      expect(notNear(expectLose(sim, /^order\.(panic|overpay)$/, 'fell for a fake'))).toBe(true);
    });
    it('never two fakes in a row; the beat speeds up towards the deadline', () => {
      const sim = new Sim('45-flash-checkout');
      const seq: string[] = [];
      const greens: number[] = [];
      let prev = String(sim.d.state);
      let start = 0;
      sim.until(() => sim.time > 13, 14, () => {
        const st = String(sim.d.state);
        if (st !== prev) {
          if (prev === 'green') greens.push(sim.time - start);
          seq.push(st);
          prev = st;
          start = sim.time;
        }
      });
      for (let i = 1; i < seq.length; i++) if (seq[i] !== 'green') expect(seq[i - 1], seq.join(' ')).toBe('green');
      expect(greens.at(-1)!).toBeLessThan(greens[0]);
    });
    it('LOSE: the sale ends with nothing ordered', () => {
      const sim = new Sim('45-flash-checkout');
      sim.step(14.2);
      expect(notNear(expectLose(sim, 'order.slow', 'missed the sale'))).toBe(true);
    });
  });
});
