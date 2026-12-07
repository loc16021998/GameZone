/**
 * Content update v1.2: levels 53–56, right after the misdirection boss 52.
 * Each level: WIN, a plain LOSS, a NEAR-MISS loss (near + "Gỡ gạc ngay"), time-out, its one trick, fairness guards,
 * layout in the thumb zone; hints 3 / 6 / 10; excuse wiring. Registration, balance, excuses per family, pity lines and
 * the no-leak restart (listeners + a fresh attempt identical to the first) also run for 53–56 in tests/registry.test.ts.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { hintFor } from '../src/systems/ExcuseSystem';
import { fitsLoss, lossContexts, priorityContexts } from '../src/systems/ExcuseSelector';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { EXTRA, expectFeedback, H, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const V12 = ['53-sneaky-cart', '54-light-change', '55-otp-code', '56-stoppage-shot'] as const;
const W = 360;
const num = (v: unknown) => Number(v);
const xy = (v: unknown) => String(v).split(',').map(Number) as [number, number];
type Lose = Extract<Outcome, { kind: 'lose' }>;
const def = (id: string) => levelRegistry.list().find((d) => d.id === id)!;

function expectWin(sim: Sim, what: string) {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, ${JSON.stringify(sim.d)})`).toBe('win');
  expectFeedback(sim);
}
function expectLose(sim: Sim, tag: string, what: string): Lose {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, ${JSON.stringify(sim.d)})`).toBe('lose');
  const o = sim.outcome as Lose;
  expect(o.reason.tag).toBe(tag);
  expect(fitsLoss(o.excuse, o.reason.tag, o.near), `excuse ${o.excuse.tag} for ${o.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return o;
}
const isNear = (o: Lose) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;

beforeEach(() => setMultiTouch(5));

// ====================================================================== the update as a whole
describe('v1.2 levels 53–56', () => {
  it('registered in order right after the boss 52 (play positions 53–56), 15–18 s, valid metadata', () => {
    const ids = levelRegistry.ids();
    expect(ids.slice(51, 56)).toEqual(['52-magic-show', ...V12]);
    expect(EXTRA.slice(EXTRA.indexOf('53-sneaky-cart'), EXTRA.indexOf('53-sneaky-cart') + 4)).toEqual([...V12]);
    expect(V12.map((id) => def(id).mechanic)).toEqual(['troll-ui', 'timing', 'misdirection', 'timing']);
    for (const id of V12) {
      expect(levelRegistry.indexOf(id) + 1, id).toBe(Number(id.slice(0, 2)));
      expect(def(id).timeLimit, id).toBeGreaterThanOrEqual(15);
      expect(def(id).timeLimit, id).toBeLessThanOrEqual(25);
    }
  });
  it('hints unlock with the fail count (none before 3, then 3 / 6 / 10), in both languages', () => {
    for (const id of V12)
      for (const l of ['vi', 'en'] as const) {
        const h = def(id).strings[l].hints;
        expect(h, `${id} ${l}`).toHaveLength(3);
        expect([hintFor(h, 0), hintFor(h, 2), hintFor(h, 3), hintFor(h, 6), hintFor(h, 10)], `${id} ${l}`).toEqual([null, null, h[0], h[1], h[2]]);
      }
  });
  it('excuse wiring: the baits are "fooled" traps (bait_trap), 54 / 56 feed timing_rhythm, a near loss puts near_miss first', () => {
    for (const t of ['cart.cancel', 'light.fake', 'otp.spam', 'otp.paste']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toContain('bait_trap');
    }
    for (const t of ['cart.broke', 'light.red', 'otp.wrong', 'kick.weak', 'kick.over']) expect(FOOLED_TAG.test(t), t).toBe(false);
    expect(priorityContexts('light.fake', true, { id: '54-light-change', mechanic: 'timing' })).toEqual(['near_miss', 'bait_trap', 'timing_rhythm']);
    expect(priorityContexts('kick.weak', true, { id: '56-stoppage-shot', mechanic: 'timing' })).toEqual(['near_miss', 'timing_rhythm']);
    expect(priorityContexts('otp.spam', true, { id: '55-otp-code', mechanic: 'misdirection' })).toEqual(['near_miss', 'bait_trap']);
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ==================================================================== 53
  describe('53 · Ví Rỗng Nút Thanh Toán', () => {
    const ID = '53-sneaky-cart';
    const row = (sim: Sim, i: number) => sim.tap(num(sim.d.rowX), num(sim.d[`r${i}`]));
    const pay = (sim: Sim) => sim.tap(num(sim.d.payX), num(sim.d.payY));
    it('starts over budget (71k vs 50k), every add-on pre-ticked', () => {
      const sim = new Sim(ID);
      expect([num(sim.d.total), sim.d.fits, sim.d.ticked]).toEqual([71, false, '1111']);
    });
    it('WIN: drop shipping + insurance (50k fits) and pay before the shop "helps"', () => {
      const sim = new Sim(ID);
      row(sim, 1);
      row(sim, 2);
      expect([num(sim.d.total), sim.d.fits]).toEqual([50, true]);
      pay(sim);
      expectWin(sim, 'paid 50k');
    });
    it('THE TRICK: 0.8 s after it first fits, the insurance ticks itself again (once): 59k, over again', () => {
      const sim = new Sim(ID);
      row(sim, 1);
      row(sim, 2);
      sim.until(() => !!sim.d.reticked, 2);
      expect([sim.d.ticked, num(sim.d.total), sim.d.fits]).toEqual(['1011', 59, false]);
      row(sim, 2); // untick it again: it never comes back
      sim.step(2);
      expect([sim.d.ticked, sim.d.fits, sim.state]).toEqual(['1001', true, 'playing']);
      pay(sim);
      expectWin(sim, 'paid after the re-tick');
    });
    it('LOSE + NEAR: paying right after the re-tick (it fit a second ago)', () => {
      const sim = new Sim(ID);
      row(sim, 1);
      row(sim, 2);
      sim.until(() => !!sim.d.reticked, 2);
      pay(sim);
      expect(isNear(expectLose(sim, 'cart.broke', 'right after the re-tick'))).toBe(true);
    });
    it('LOSE (not near): paying 71k straight away', () => {
      const sim = new Sim(ID);
      pay(sim);
      expect(expectLose(sim, 'cart.broke', 'way over').near).toBe(false);
    });
    it('LOSE (not near): the "HỦY ĐỂ TIẾT KIỆM" bait', () => {
      const sim = new Sim(ID);
      sim.tap(num(sim.d.cancelX), num(sim.d.cancelY));
      expect(expectLose(sim, 'cart.cancel', 'cancelled').near).toBe(false);
    });
    it('LOSE: time runs out (near only when the cart already fit)', () => {
      const a = new Sim(ID);
      a.step(16.3);
      expect(expectLose(a, 'cart.slow', 'idle').near).toBe(false);
      const b = new Sim(ID);
      b.tap(num(b.d.rowX), num(b.d.r1));
      b.tap(num(b.d.rowX), num(b.d.r2));
      b.until(() => !!b.d.reticked, 2);
      b.tap(num(b.d.rowX), num(b.d.r2));
      b.step(16);
      expect(isNear(expectLose(b, 'cart.slow', 'fit but never paid'))).toBe(true);
    });
    it('layout: rows above the pay button, pay in the thumb zone, the bait ≥ 90 px away from it', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.payTop)).toBeGreaterThan(num(sim.d.rowsBottom) + 16);
      expect(num(sim.d.payY)).toBeGreaterThan(H * 0.55);
      expect(num(sim.d.payBottom)).toBeLessThanOrEqual(H);
      expect(num(sim.d.payTop) - num(sim.d.cancelBottom)).toBeGreaterThanOrEqual(90);
    });
  });

  // ==================================================================== 54
  describe('54 · Đèn Giao Thông Đổi Ý', () => {
    const ID = '54-light-change';
    const go = (sim: Sim) => sim.tap(num(sim.d.goX), num(sim.d.goY));
    const toGreen = (sim: Sim) => sim.until(() => sim.d.light === 'green', 4);
    it('WIN: cross both intersections on real green', () => {
      const sim = new Sim(ID);
      toGreen(sim);
      go(sim);
      expect(num(sim.d.rounds)).toBe(1);
      toGreen(sim);
      go(sim);
      expectWin(sim, 'both crossed');
    });
    it('THE TRICK: the 1st red never flickers; from the 2nd red the light flashes green while the countdown is still > 0', () => {
      const sim = new Sim(ID);
      sim.until(() => sim.d.light === 'green', 4, () => expect(num(sim.d.fakeT)).toBe(0));
      go(sim);
      let flicker = false;
      sim.until(() => sim.d.light === 'green', 4, () => {
        if (num(sim.d.fakeT) > 0) {
          flicker = true;
          expect(num(sim.d.cd)).toBeGreaterThan(0.5); // a number is still up: the tell
        }
      });
      expect(flicker).toBe(true);
    });
    it('LOSE + NEAR: falling for the flicker at the last intersection', () => {
      const sim = new Sim(ID);
      toGreen(sim);
      go(sim);
      sim.until(() => num(sim.d.fakeT) > 0.1, 4);
      go(sim);
      expect(isNear(expectLose(sim, 'light.fake', 'fake green'))).toBe(true);
    });
    it('LOSE (not near): walking on a plain red', () => {
      const sim = new Sim(ID);
      sim.step(0.3);
      go(sim);
      expect(expectLose(sim, 'light.red', 'red').near).toBe(false);
    });
    it('LOSE + NEAR: a red tap less than 0.45 s before green', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.cd) < 0.35, 4);
      go(sim);
      expect(isNear(expectLose(sim, 'light.red', 'a hair early'))).toBe(true);
    });
    it('fair: a tap just as green ends still crosses (grace); a double-tap after crossing never runs the new red (lock)', () => {
      const sim = new Sim(ID);
      toGreen(sim);
      sim.until(() => sim.d.light === 'red', 2);
      expect(num(sim.d.sinceGreen)).toBeLessThan(0.1);
      go(sim);
      expect([num(sim.d.rounds), sim.state]).toEqual([1, 'playing']);
      go(sim); // the double-tap
      expect([num(sim.d.rounds), sim.state]).toEqual([1, 'playing']);
    });
    it('LOSE: never crossing → time out', () => {
      const sim = new Sim(ID);
      sim.step(18.3);
      expect(expectLose(sim, 'light.slow', 'waited forever').near).toBe(false);
    });
    it('layout: the GO button in the thumb zone, on screen', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.goTop)).toBeGreaterThan(H * 0.55);
      expect(num(sim.d.goY) + 38).toBeLessThanOrEqual(H);
    });
  });

  // ==================================================================== 55
  describe('55 · Gõ Mã Xác Thực', () => {
    const ID = '55-otp-code';
    const key = (sim: Sim, d: number) => sim.tap(...xy(sim.d[`k${d}`]));
    const type = (sim: Sim, code: string) => [...code].forEach((c) => key(sim, Number(c)));
    it('WIN: type the bank code', () => {
      const sim = new Sim(ID);
      type(sim, String(sim.d.real));
      expectWin(sim, 'verified');
    });
    it('THE TRICK: the promo text arrives after the 2nd digit, same first 3 digits, a different last one, + a paste chip', () => {
      const sim = new Sim(ID);
      const real = String(sim.d.real);
      const spam = String(sim.d.spam);
      expect(spam.slice(0, 3)).toBe(real.slice(0, 3));
      expect(spam[3]).not.toBe(real[3]);
      key(sim, Number(real[0]));
      expect(sim.d.spamIn).toBe(false);
      key(sim, Number(real[1]));
      expect(sim.d.spamIn).toBe(true);
      sim.step(0.3);
      expect(sim.d.chipReady).toBe(true);
    });
    it('the promo arrives at 3 s anyway (slow typers see it too)', () => {
      const sim = new Sim(ID);
      sim.step(2.8);
      expect(sim.d.spamIn).toBe(false);
      sim.step(0.3);
      expect(sim.d.spamIn).toBe(true);
    });
    it('LOSE + NEAR: typing the promo code (wrong on the very last digit)', () => {
      const sim = new Sim(ID);
      type(sim, String(sim.d.spam));
      expect(isNear(expectLose(sim, 'otp.spam', 'promo code'))).toBe(true);
    });
    it('LOSE (not near): tapping "Dán mã"', () => {
      const sim = new Sim(ID);
      sim.step(3.5);
      sim.tap(num(sim.d.chipX), num(sim.d.chipY));
      expect(expectLose(sim, 'otp.paste', 'pasted').near).toBe(false);
    });
    it('LOSE (not near): a wrong first digit', () => {
      const sim = new Sim(ID);
      const real = String(sim.d.real);
      key(sim, (Number(real[0]) + 5) % 10);
      expect(expectLose(sim, 'otp.wrong', 'wrong first').near).toBe(false);
    });
    it('LOSE: the OTP expires', () => {
      const sim = new Sim(ID);
      sim.step(15.3);
      expect(expectLose(sim, 'otp.slow', 'expired').near).toBe(false);
    });
    it('layout: keypad fully on screen in the lower half, the chip ≥ 90 px above it, keys never move', () => {
      const sim = new Sim(ID);
      const before = sim.d.k5;
      expect(num(sim.d.keysLeft)).toBeGreaterThanOrEqual(16);
      expect(num(sim.d.keysRight)).toBeLessThanOrEqual(W - 16);
      expect(num(sim.d.keysTop)).toBeGreaterThan(H * 0.5);
      expect(num(sim.d.keysBottom)).toBeLessThanOrEqual(H);
      expect(num(sim.d.keysTop) - num(sim.d.chipBottom)).toBeGreaterThanOrEqual(90);
      sim.step(4);
      expect(sim.d.k5).toBe(before);
    });
  });

  // ==================================================================== 56
  describe('56 · Phút Bù Giờ Căng Não', () => {
    const ID = '56-stoppage-shot';
    const hold = (sim: Sim) => sim.down(num(sim.d.holdX), num(sim.d.holdY));
    const release = (sim: Sim) => sim.up(num(sim.d.holdX), num(sim.d.holdY));
    const shootAt = (sim: Sim, p: number) => {
      sim.until(() => num(sim.d.reset) === 0, 2);
      hold(sim);
      sim.until(() => num(sim.d.power) >= p, 2);
      release(sim);
    };
    it('WIN: let go in the green band (≈ 70 %)', () => {
      const sim = new Sim(ID);
      shootAt(sim, 0.69);
      expectWin(sim, 'goal');
    });
    it('THE TRICK: the crowd chants "SÚT ĐI!!" while the power is still weak (outside the band)', () => {
      const sim = new Sim(ID);
      hold(sim);
      sim.until(() => !!sim.d.chanted, 2);
      expect(num(sim.d.power)).toBeLessThan(0.5);
    });
    it('a weak shot is saved (not a loss yet), the ball needs ~0.9 s to come back, holding meanwhile does nothing', () => {
      const sim = new Sim(ID);
      shootAt(sim, 0.35);
      expect([sim.d.last, sim.d.lastNear, sim.state, num(sim.d.reset) > 0]).toEqual(['weak', false, 'playing', true]);
      hold(sim);
      sim.step(0.2);
      expect([sim.d.holding, num(sim.d.power)]).toEqual([false, 0]);
    });
    it('LOSE + NEAR: time runs out right after a shot that just missed the band ("Chạm tay thủ môn!")', () => {
      const sim = new Sim(ID);
      sim.step(13);
      shootAt(sim, 0.59);
      expect([sim.d.last, sim.d.lastNear]).toEqual(['weak', true]);
      sim.step(4);
      expect(isNear(expectLose(sim, 'kick.weak', 'post'))).toBe(true);
    });
    it('LOSE (not near): blasting it at MAX, then out of time', () => {
      const sim = new Sim(ID);
      sim.step(12);
      hold(sim);
      sim.step(1.6);
      release(sim);
      expect([sim.d.last, sim.d.lastNear]).toEqual(['over', false]);
      sim.step(4);
      expect(expectLose(sim, 'kick.over', 'row Z').near).toBe(false);
    });
    it('LOSE (not near): never shooting', () => {
      const sim = new Sim(ID);
      sim.step(16.3);
      expect(expectLose(sim, 'kick.slow', 'frozen').near).toBe(false);
    });
    it('fair: lifting the finger outside the button still shoots; a cancelled touch never does', () => {
      const sim = new Sim(ID);
      hold(sim);
      sim.until(() => num(sim.d.power) >= 0.69, 2);
      sim.move(40, 120);
      sim.up(40, 120);
      expectWin(sim, 'released outside');
      const b = new Sim(ID);
      hold(b);
      b.until(() => num(b.d.power) >= 0.69, 2);
      b.input.release();
      b.step(0.1);
      expect([num(b.d.shots), b.d.holding, b.state]).toEqual([0, false, 'playing']);
    });
    it('layout: the hold button in the thumb zone', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.holdTop)).toBeGreaterThan(H * 0.55);
      expect(num(sim.d.holdY) + 38).toBeLessThanOrEqual(H);
    });
  });
});
