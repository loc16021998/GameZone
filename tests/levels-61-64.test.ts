/**
 * Content update: levels 61–64 (after 57–60). Each: WIN, a plain LOSS, a NEAR-MISS loss, its one trick, fairness guards,
 * the controls in the thumb zone. Registration, balance, excuses, hints, no engine sounds and the no-leak restart also
 * run for 61–64 in registry / hints / level-sounds tests.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { fitsLoss, lossContexts } from '../src/systems/ExcuseSelector';
import { hintFor } from '../src/systems/ExcuseSystem';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { EXTRA, expectFeedback, H, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const NEW = ['61-zipper-snag', '62-route-home', '63-noodle-timer', '64-snack-swipe'] as const;
const DT = 1 / 60;
const num = (v: unknown) => Number(v);
const xy = (v: unknown) => String(v).split(',').map(Number) as [number, number];
type Lose = Extract<Outcome, { kind: 'lose' }>;
const def = (id: string) => levelRegistry.list().find((d) => d.id === id)!;

function expectWin(sim: Sim, what: string) {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (${sim.state}, ${JSON.stringify(sim.d)})`).toBe('win');
  expectFeedback(sim);
}
function expectLose(sim: Sim, tag: string, what: string): Lose {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (${sim.state}, ${JSON.stringify(sim.d)})`).toBe('lose');
  const o = sim.outcome as Lose;
  expect(o.reason.tag).toBe(tag);
  expect(fitsLoss(o.excuse, o.reason.tag, o.near), `excuse ${o.excuse.tag} for ${o.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return o;
}
const isNear = (o: Lose) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;

beforeEach(() => setMultiTouch(5));

describe('levels 61–64 as a whole', () => {
  it('registered right after 60 (play positions 61–64), 16–20 s, 3 hints at 3 / 6 / 10 fails', () => {
    expect(levelRegistry.ids().slice(59, 64)).toEqual(['60-queue-number', ...NEW]);
    expect(EXTRA.slice(20, 24)).toEqual([...NEW]);
    expect(NEW.map((id) => def(id).mechanic)).toEqual(['physics', 'rules', 'patience', 'misdirection']);
    for (const id of NEW) {
      expect(levelRegistry.indexOf(id) + 1).toBe(Number(id.slice(0, 2)));
      expect(def(id).timeLimit).toBeGreaterThanOrEqual(15);
      expect(def(id).timeLimit).toBeLessThanOrEqual(25);
      const h = def(id).strings.vi.hints;
      expect([hintFor(h, 2), hintFor(h, 3), hintFor(h, 6), hintFor(h, 10)], id).toEqual([null, h[0], h[1], h[2]]);
    }
  });
  it('excuse wiring: the tricks are "fooled" bait traps; the plain mistakes are not', () => {
    for (const t of ['route.sign', 'noodle.fake', 'snack.disguise']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toContain('bait_trap');
    }
    for (const t of ['zip.snag', 'route.lost', 'noodle.raw', 'noodle.soggy', 'snack.wrong']) expect(FOOLED_TAG.test(t), t).toBe(false);
    expect(lossContexts('zip.snag')).toContain('physics_fail');
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ==================================================================== 61
  describe('61 · Kéo Khóa Cặp', () => {
    const ID = '61-zipper-snag';
    const Y = H * 0.85; // the thumb, low on the phone: a relative drag works anywhere
    /** drag the finger right at `v` px/s until the pull reaches `to` (or the attempt ends) */
    const pull = (sim: Sim, v: number, to: number, fx: { x: number }) => {
      while (sim.state === 'playing' && !sim.outcome && num(sim.d.px) < to - 0.5) {
        fx.x += v * DT;
        sim.move(fx.x, Y);
        sim.step(DT);
      }
    };
    const grab = (sim: Sim) => {
      const f = { x: 30 };
      sim.down(f.x, Y);
      return f;
    };
    const snag = (sim: Sim) => [num(sim.d.threadX) - num(sim.d.snagW) / 2, num(sim.d.threadX) + num(sim.d.snagW) / 2];
    it('WIN: fast on the smooth part, slow across the thread, fast again', () => {
      const sim = new Sim(ID);
      const f = grab(sim);
      const [a, b] = snag(sim);
      pull(sim, 500, a - 4, f);
      pull(sim, 110, b + 4, f);
      pull(sim, 500, num(sim.d.x1), f);
      expectWin(sim, 'zipped');
    });
    it('LOSE (not near): racing across the thread', () => {
      const sim = new Sim(ID);
      const f = grab(sim);
      pull(sim, 500, num(sim.d.x1), f);
      expect(expectLose(sim, 'zip.snag', 'raced').near).toBe(false);
    });
    it('LOSE + NEAR: just a little too fast across the thread', () => {
      const sim = new Sim(ID);
      const f = grab(sim);
      const [a] = snag(sim);
      pull(sim, 500, a - 4, f);
      pull(sim, 200, num(sim.d.x1), f);
      expect(isNear(expectLose(sim, 'zip.snag', 'a bit fast'))).toBe(true);
    });
    it('fair: letting go keeps the pull where it is; the zipper never goes back; a drag starts anywhere', () => {
      const sim = new Sim(ID);
      const f = grab(sim);
      pull(sim, 300, 120, f);
      const at = num(sim.d.px);
      sim.up(f.x, Y);
      sim.step(0.3);
      expect([num(sim.d.px), sim.d.grabbed, sim.state]).toEqual([at, false, 'playing']);
      sim.down(200, H * 0.3); // anywhere
      sim.move(150, H * 0.3); // leftwards: nothing
      sim.step(DT);
      expect(num(sim.d.px)).toBe(at);
    });
    it('LOSE: never finishing (near when ≥ 85 % zipped)', () => {
      const sim = new Sim(ID);
      sim.step(16.3);
      expect(expectLose(sim, 'zip.slow', 'idle').near).toBe(false);
    });
  });

  // ==================================================================== 62
  describe('62 · Nhớ Đường Về Nhà', () => {
    const ID = '62-route-home';
    const turn = (sim: Sim, i: number) => {
      sim.until(() => num(sim.d.show) === 0 && num(sim.d.walk) === 0, 5);
      sim.tap(...xy(sim.d[`b${i}`]));
    };
    const route = (sim: Sim) => String(sim.d.route).split('').map(Number);
    it('WIN: follow Mom\'s route (ignore the shortcut sign)', () => {
      const sim = new Sim(ID);
      for (const d of route(sim)) turn(sim, d);
      expectWin(sim, 'home');
    });
    it('the route is shown first: taps meanwhile do nothing', () => {
      const sim = new Sim(ID);
      sim.step(1);
      for (let i = 0; i < 3; i++) sim.tap(...xy(sim.d[`b${i}`]));
      expect([num(sim.d.step), sim.state]).toEqual([0, 'playing']);
    });
    it('THE TRICK: at crossroad 3 the sign points elsewhere; following it → lost', () => {
      const sim = new Sim(ID);
      const r = route(sim);
      expect(num(sim.d.signDir)).not.toBe(r[2]);
      turn(sim, r[0]);
      turn(sim, r[1]);
      turn(sim, num(sim.d.signDir));
      const o = expectLose(sim, 'route.sign', 'shortcut');
      expect(o.near).toBe(false);
    });
    it('LOSE (not near) on the 1st crossroad; LOSE + NEAR on the last', () => {
      const a = new Sim(ID);
      turn(a, (route(a)[0] + 1) % 3);
      expect(expectLose(a, 'route.lost', 'first').near).toBe(false);
      const b = new Sim(ID);
      const r = route(b);
      for (let k = 0; k < 3; k++) turn(b, r[k]);
      turn(b, (r[3] + 1) % 3);
      expect(isNear(expectLose(b, 'route.lost', 'last'))).toBe(true);
    });
    it('a double-tap never skips a crossroad (walking between them)', () => {
      const sim = new Sim(ID);
      const r = route(sim);
      turn(sim, r[0]);
      sim.tap(...xy(sim.d[`b${r[1]}`]));
      expect(num(sim.d.step)).toBe(1);
    });
    it('the 3 buttons are in the thumb zone', () => {
      expect(num(new Sim(ID).d.btnTop)).toBeGreaterThan(H * 0.55);
    });
  });

  // ==================================================================== 63
  describe('63 · Mì Ăn Liền Ba Phút', () => {
    const ID = '63-noodle-timer';
    const open = (sim: Sim) => sim.tap(num(sim.d.openX), num(sim.d.openY));
    it('WIN: open at 3:00–3:40 (the lid turns green)', () => {
      const sim = new Sim(ID);
      sim.until(() => !!sim.d.ready, 10);
      open(sim);
      expectWin(sim, 'perfect');
    });
    it('THE TRICK: the kettle + brother at 2:00 (lid not green); opening then → hard noodles', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.fake) > 0.1, 10);
      expect(num(sim.d.min)).toBeGreaterThanOrEqual(2);
      expect(sim.d.ready).toBe(false);
      open(sim);
      expect(expectLose(sim, 'noodle.fake', 'kettle').near).toBe(false);
    });
    it('LOSE + NEAR: opening at 2:45–2:59; LOSE (not near): right away', () => {
      const a = new Sim(ID);
      a.until(() => num(a.d.min) >= 2.8, 10);
      open(a);
      expect(isNear(expectLose(a, 'noodle.raw', '2:48'))).toBe(true);
      const b = new Sim(ID);
      b.until(() => !!b.d.started, 2);
      b.step(0.5);
      open(b);
      expect(expectLose(b, 'noodle.raw', 'at once').near).toBe(false);
    });
    it('LOSE + NEAR: past 3:40 (mushy), by a late tap or by waiting till 4:00', () => {
      const a = new Sim(ID);
      a.until(() => num(a.d.min) > 3.75, 10);
      open(a);
      expect(isNear(expectLose(a, 'noodle.soggy', 'late tap'))).toBe(true);
      const b = new Sim(ID);
      b.until(() => num(b.d.min) >= 4, 12);
      expect(isNear(expectLose(b, 'noodle.soggy', 'waited'))).toBe(true);
    });
    it('the button is in the thumb zone', () => {
      expect(num(new Sim(ID).d.openTop)).toBeGreaterThan(H * 0.55);
    });
  });

  // ==================================================================== 64
  describe('64 · Mẹ Duyệt Đồ Ăn Vặt', () => {
    const ID = '64-snack-swipe';
    const swipe = (sim: Sim, keep: boolean) => {
      sim.until(() => num(sim.d.next) === 0, 2);
      const x = num(sim.d.cardX);
      const y = num(sim.d.cardY);
      sim.drag(x, y, x + (keep ? 120 : -120), y, 6);
    };
    const button = (sim: Sim, keep: boolean) => {
      sim.until(() => num(sim.d.next) === 0, 2);
      sim.tap(num(keep ? sim.d.keepX : sim.d.dropX), num(sim.d.btnY));
    };
    it('the deck: 6 cards, the 5th is a red-sticker snack with a healthy name', () => {
      const deck = String(new Sim(ID).d.deck);
      expect(deck).toHaveLength(6);
      expect(deck[4]).toBe('D');
    });
    it('WIN: swipe each card by its sticker (and the same with the two buttons)', () => {
      const a = new Sim(ID);
      for (let i = 0; i < 6; i++) swipe(a, !!a.d.ok);
      expectWin(a, 'swipes');
      const b = new Sim(ID);
      for (let i = 0; i < 6; i++) button(b, !!b.d.ok);
      expectWin(b, 'buttons');
    });
    it('THE TRICK: keeping the snack in disguise → lose', () => {
      const sim = new Sim(ID);
      for (let i = 0; i < 4; i++) swipe(sim, !!sim.d.ok);
      expect(sim.d.disguise).toBe(true);
      swipe(sim, true);
      expect(expectLose(sim, 'snack.disguise', 'disguise').near).toBe(false);
    });
    it('LOSE (not near) on card 1; LOSE + NEAR on the last card', () => {
      const a = new Sim(ID);
      swipe(a, !a.d.ok);
      expect(expectLose(a, 'snack.wrong', 'first').near).toBe(false);
      const b = new Sim(ID);
      for (let i = 0; i < 5; i++) swipe(b, !!b.d.ok);
      swipe(b, !b.d.ok);
      expect(isNear(expectLose(b, 'snack.wrong', 'last'))).toBe(true);
    });
    it('a short drag (< 70 px) is not a swipe: the card springs back, nothing decided', () => {
      const sim = new Sim(ID);
      const x = num(sim.d.cardX);
      const y = num(sim.d.cardY);
      sim.drag(x, y, x + 40, y, 4);
      expect([num(sim.d.idx), sim.state]).toEqual([0, 'playing']);
    });
    it('the buttons are in the thumb zone', () => {
      expect(num(new Sim(ID).d.btnTop)).toBeGreaterThan(H * 0.55);
    });
  });
});
