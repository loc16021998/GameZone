/**
 * Win / lose (fail_excuse) / near-miss / reset of pack part 2 — pack levels 11–20 = folders 28–37
 * (school & daily life). Same harness and rules as levels-gameplay.test.ts; every scenario on 5 seeds.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { DT, seedRandom, setMultiTouch, Sim, type Outcome, expectFeedback } from './harness';
import { fitsLoss } from '../src/systems/ExcuseSelector';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);
type Lose = Extract<Outcome, { kind: 'lose' }>;

function expectWin(sim: Sim, what: string) {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, t=${sim.time.toFixed(2)}, ${JSON.stringify(sim.d)})`).toBe('win');
  expect(sim.states.at(-1)).toBe('win');
  expectFeedback(sim);
}

function expectLose(sim: Sim, tag: string | RegExp, what: string): Lose {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, ${JSON.stringify(sim.d)})`).toBe('lose');
  const o = sim.outcome as Lose;
  if (typeof tag === 'string') expect(o.reason.tag).toBe(tag);
  else expect(o.reason.tag).toMatch(tag);
  expect(sim.states.at(-1)).toBe('fail_excuse');
  expect(fitsLoss(o.excuse, o.reason.tag, o.near), `excuse ${o.excuse.tag} for ${o.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return o;
}

const isNear = (o: { near: boolean; nearHook: number | null }) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;
const noHook = (o: { nearHook: number | null }) => o.nearHook === null;

beforeEach(() => setMultiTouch(5));

describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ------------------------------------------------------------------ 28 (pack 11)
  describe('28 · Giơ Tay Xin Đi Vệ Sinh', () => {
    /** one quick vertical swipe that sets the hand height */
    const setHand = (sim: Sim, target: number) => {
      const dy = (target - num(sim.d.hand)) * 140;
      if (Math.abs(dy) < 1) return;
      sim.down(180, 500);
      sim.move(180, 500 - dy);
      sim.up(180, 500 - dy);
    };
    it('WIN: raise while she writes, half-way down at the warning, up again when she turns away', () => {
      const sim = new Sim('28-raise-hand');
      sim.until(() => sim.state !== 'playing', 12, () => {
        const writing = sim.d.phase === 'write' && num(sim.d.phaseT) > 0.1;
        setHand(sim, writing ? 1 : 0.4);
      });
      expectWin(sim, 'she lets him go');
    });
    it('LOSE: hand kept high while she faces the class → called to the board', () => {
      const sim = new Sim('28-raise-hand');
      setHand(sim, 1);
      sim.step(12);
      expect(noHook(expectLose(sim, 'hand.called', 'called'))).toBe(num(sim.outcome && (sim.outcome as Lose).reason.closeness) < NEAR_HOOK_AT);
    });
    it('NEAR: almost heard (≥ 85 %) and then caught raising it again too early', () => {
      const sim = new Sim('28-raise-hand');
      let wait = false;
      sim.until(() => sim.state !== 'playing', 12, () => {
        if (num(sim.d.heard) >= 2.12) wait = true; // nearly heard (≥ 88 %): stop raising…
        if (wait) setHand(sim, sim.d.phase === 'face' ? 1 : 0.3); // … then raise it right in her face
        else setHand(sim, sim.d.phase === 'write' && num(sim.d.phaseT) > 0.1 ? 1 : 0.4);
      });
      expect(isNear(expectLose(sim, 'hand.called', 'caught at 88 %'))).toBe(true);
    });
    it('a swipe is relative and the hand keeps its height on release', () => {
      const sim = new Sim('28-raise-hand');
      sim.down(100, 600);
      sim.move(100, 530);
      sim.up(100, 530);
      expect(num(sim.d.hand)).toBeCloseTo(0.5, 1);
      sim.step(0.2);
      expect(num(sim.d.hand)).toBeCloseTo(0.5, 1);
    });
  });

  // ------------------------------------------------------------------ 29 (pack 12)
  describe('29 · Cất Vở Nháp', () => {
    const slideIn = (sim: Sim, frames: number) => {
      const x = num(sim.d.nbX);
      const y = num(sim.d.nbY);
      sim.down(x, y);
      for (let k = 1; k <= frames; k++) {
        sim.move(x, y + (160 * k) / frames);
        sim.step(DT);
      }
      sim.up(x, y + 160);
    };
    it('WIN: slide it in gently, then keep a finger on the corner until he has passed', () => {
      const sim = new Sim('29-hide-draft');
      slideIn(sim, 40); // 160 px in 0.33 s ≈ 480 px/s
      expect(num(sim.d.inProg)).toBe(1);
      sim.down(num(sim.d.cornerX), num(sim.d.cornerY));
      sim.step(13);
      expectWin(sim, 'unseen');
    });
    it('LOSE: a yank tears the paper', () => {
      const sim = new Sim('29-hide-draft');
      slideIn(sim, 3); // 160 px in 25 ms
      expect(noHook(expectLose(sim, 'draft.rip', 'ripped'))).toBe(true);
    });
    it('LOSE + NEAR: in the drawer, but the corner pops out as he passes', () => {
      const sim = new Sim('29-hide-draft');
      slideIn(sim, 40);
      sim.step(13);
      expect(isNear(expectLose(sim, 'draft.seen', 'corner seen'))).toBe(true);
    });
    it('LOSE: never hidden at all (no near miss)', () => {
      const sim = new Sim('29-hide-draft');
      sim.step(13);
      expect(isNear(expectLose(sim, 'draft.seen', 'on the desk'))).toBe(false);
    });
  });

  // ------------------------------------------------------------------ 30 (pack 13)
  describe('30 · Bấm Chuông Đúng Phút 45', () => {
    const ring = (sim: Sim) => sim.tap(num(sim.d.bellX), num(sim.d.bellY));
    it('WIN: ring when the hand truly rests on the mark', () => {
      const sim = new Sim('30-school-bell');
      sim.until(() => sim.time >= 10.05, 11);
      expect(sim.d.shown).toBe(60);
      ring(sim);
      expectWin(sim, 'on the mark');
    });
    it('the last seconds troll: the hand goes back one tick, then skips one', () => {
      const sim = new Sim('30-school-bell');
      const seen: number[] = [];
      sim.until(() => sim.time >= 9.5, 10, () => seen.at(-1) !== sim.d.shown && seen.push(num(sim.d.shown)));
      expect(seen.slice(-5)).toEqual([55, 56, 55, 57, 59]);
    });
    it('LOSE + NEAR: fooled by the fake arrival on the mark', () => {
      const sim = new Sim('30-school-bell');
      sim.until(() => sim.d.shown === 60, 10);
      expect(sim.time).toBeLessThan(10);
      ring(sim);
      expect(isNear(expectLose(sim, 'bell.fake', 'fake arrival'))).toBe(true);
    });
    it('LOSE: way too early (no near miss)', () => {
      const sim = new Sim('30-school-bell');
      sim.step(4);
      ring(sim);
      expect(isNear(expectLose(sim, 'bell.early', 'early'))).toBe(false);
    });
    it('LOSE: never ringing → "too slow", never offered as "so close"', () => {
      const sim = new Sim('30-school-bell');
      sim.step(12);
      expect(noHook(expectLose(sim, 'bell.late', 'late'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 31 (pack 14)
  describe('31 · Mở Nắp Hộp Cơm Nóng', () => {
    const crack = (sim: Sim, seconds: number) => {
      const x = num(sim.d.lidX);
      const y = num(sim.d.lidY);
      sim.down(x, y);
      sim.move(x, y - 30);
      sim.step(seconds);
      sim.up(x, y - 30);
      sim.step(0.2);
    };
    const liftOff = (sim: Sim) => {
      const x = num(sim.d.lidX);
      const y = num(sim.d.lidY);
      sim.down(x, y);
      sim.move(x, y - 60);
      sim.move(x, y - 130);
    };
    it('one long crack is not enough (a crack releases at most one share of steam)', () => {
      const sim = new Sim('31-lunch-box');
      crack(sim, 1.5);
      expect(num(sim.d.pressure)).toBeCloseTo(0.55, 2);
    });
    it('WIN: crack it twice to vent, then lift it off', () => {
      const sim = new Sim('31-lunch-box');
      crack(sim, 0.45);
      crack(sim, 0.45);
      expect(num(sim.d.pressure)).toBeLessThanOrEqual(0.3);
      liftOff(sim);
      expectWin(sim, 'opened safely');
    });
    it('LOSE: lifting it straight away → steam blast (no near miss)', () => {
      const sim = new Sim('31-lunch-box');
      liftOff(sim);
      expect(noHook(expectLose(sim, 'lunch.rush', 'rushed'))).toBe(true);
    });
    it('LOSE + NEAR: vented almost enough (gauge just above green) and lifted', () => {
      const sim = new Sim('31-lunch-box');
      crack(sim, 0.45);
      crack(sim, 0.2); // the second crack too short: pressure just above green
      expect(num(sim.d.pressure)).toBeGreaterThan(0.3);
      liftOff(sim);
      expect(isNear(expectLose(sim, 'lunch.burn', 'almost safe'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 32 (pack 15)
  describe('32 · Xếp Hàng Mua Xôi', () => {
    const refuse = (sim: Sim) => {
      sim.down(num(sim.d.keepX), num(sim.d.keepY));
      sim.step(0.55);
      sim.up(num(sim.d.keepX), num(sim.d.keepY));
    };
    const yieldNow = (sim: Sim) => sim.tap(num(sim.d.yesX), num(sim.d.yesY));
    it('WIN: press-and-hold "Giữ chỗ" every time someone asks', () => {
      const sim = new Sim('32-sticky-rice-queue');
      sim.until(() => sim.state !== 'playing', 15, () => sim.d.asking && refuse(sim));
      expectWin(sim, 'got the rice');
      expect(sim.d.yields).toBe(0);
    });
    it('a TAP on "Giữ chỗ" is not enough (must be held)', () => {
      const sim = new Sim('32-sticky-rice-queue');
      sim.until(() => !!sim.d.asking, 3);
      sim.tap(num(sim.d.keepX), num(sim.d.keepY));
      sim.step(1.8);
      expect(sim.d.yields).toBe(1);
    });
    it('WIN even after yielding twice (the 2 allowed favours)', () => {
      const sim = new Sim('32-sticky-rice-queue');
      let n = 0;
      sim.until(() => sim.state !== 'playing', 15, () => {
        if (!sim.d.asking) return;
        if (n < 2) (yieldNow(sim), n++);
        else refuse(sim);
      });
      expectWin(sim, 'two favours');
    });
    it('LOSE: the 3rd yield → back of the line, no rice left', () => {
      const sim = new Sim('32-sticky-rice-queue');
      sim.until(() => sim.state !== 'playing', 15, () => sim.d.asking && yieldNow(sim));
      expectLose(sim, 'queue.yield', 'three yields');
    });
    it('NEAR: the 3rd yield (by silence) right when it was almost your turn', () => {
      const sim = new Sim('32-sticky-rice-queue');
      let n = 0;
      sim.until(() => sim.state !== 'playing', 15, () => {
        if (!sim.d.asking || n >= 3) return;
        n++;
        if (n <= 2) yieldNow(sim);
        else if (n === 3) refuse(sim);
        // the 4th request is ignored: silence means yes
      });
      expect(isNear(expectLose(sim, 'queue.yield', 'silent 3rd yield'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 33 (pack 16)
  describe('33 · Cắt Móng Tay', () => {
    it('WIN: quick taps while the line is on the white tip, three nails', () => {
      const sim = new Sim('33-nail-clip');
      sim.until(() => sim.state !== 'playing', 12, () => {
        if (num(sim.d.pos) < num(sim.d.white) * 0.6) sim.tap(180, 600);
      });
      expectWin(sim, 'three clean cuts');
    });
    it('LOSE: cutting on the pink part', () => {
      const sim = new Sim('33-nail-clip');
      sim.until(() => num(sim.d.pos) > 0.7, 3);
      sim.tap(180, 600);
      expect(isNear(expectLose(sim, 'nail.ouch', 'ouch'))).toBe(false);
    });
    it('holding too long flips the clipper (the line reverses and speeds up)', () => {
      const sim = new Sim('33-nail-clip');
      sim.until(() => num(sim.d.pos) > 0.3 && num(sim.d.dir) > 0, 3);
      sim.down(180, 600);
      sim.step(0.5);
      expect(sim.d).toMatchObject({ flipped: true, dir: -1 });
    });
    it('NEAR: two nails done, the third cut just past the white edge', () => {
      const sim = new Sim('33-nail-clip');
      sim.until(() => num(sim.d.cut) >= 2 || sim.state !== 'playing', 12, () => {
        if (num(sim.d.pos) < num(sim.d.white) * 0.6) sim.tap(180, 600);
      });
      sim.until(() => num(sim.d.pos) > num(sim.d.white) + 0.005 && num(sim.d.pos) < num(sim.d.white) + 0.04, 4);
      sim.tap(180, 600);
      expect(isNear(expectLose(sim, 'nail.ouch', 'just past the edge'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 34 (pack 17)
  describe('34 · Gấp Chăn', () => {
    const fold = (sim: Sim, i: number, frames: number) => {
      const x = num(sim.d[`c${i}x`]);
      const y = num(sim.d[`c${i}y`]);
      const cx = num(sim.d.cx);
      const cy = num(sim.d.cy);
      sim.drag(x, y, x + (cx - x) * 0.6, y + (cy - y) * 0.6, frames);
    };
    it('WIN: four calm swipes toward the middle', () => {
      const sim = new Sim('34-fold-blanket');
      for (let i = 0; i < 4; i++) fold(sim, i, 30);
      expectWin(sim, 'neatly folded');
    });
    it('a hard 4th swipe pops every corner open again; the first three can be fast', () => {
      const sim = new Sim('34-fold-blanket');
      for (let i = 0; i < 3; i++) fold(sim, i, 3);
      expect(sim.d.folded).toBe(3);
      fold(sim, 3, 3);
      expect(sim.d).toMatchObject({ folded: 0, pops: 1 });
      expect(sim.state).toBe('playing');
    });
    it('LOSE: popped and out of time', () => {
      const sim = new Sim('34-fold-blanket');
      for (let i = 0; i < 4; i++) fold(sim, i, 3);
      sim.step(14);
      expect(isNear(expectLose(sim, 'blanket.pop', 'popped'))).toBe(false);
    });
    it('NEAR: only the last corner missing when the inspector arrives', () => {
      const sim = new Sim('34-fold-blanket');
      for (let i = 0; i < 3; i++) fold(sim, i, 30);
      sim.step(14);
      expect(isNear(expectLose(sim, 'blanket.slow', 'three of four'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 35 (pack 18)
  describe('35 · Quét Mã Khi Mạng Chập Chờn', () => {
    const press = (sim: Sim, id = 1) => sim.down(num(sim.d.btnX), num(sim.d.btnY), id);
    it('WIN: hold, stay calm through the "searching for signal" stall', () => {
      const sim = new Sim('35-qr-pay');
      press(sim);
      sim.until(() => !!sim.d.stalled, 4);
      sim.step(6);
      expectWin(sim, 'paid');
    });
    it('letting go before 90 % starts over; lifting during the stall only pauses', () => {
      const sim = new Sim('35-qr-pay');
      press(sim);
      sim.step(1.5);
      sim.up(num(sim.d.btnX), num(sim.d.btnY));
      expect(num(sim.d.prog)).toBe(0);
      press(sim);
      sim.until(() => !!sim.d.stalled, 4);
      sim.up(num(sim.d.btnX), num(sim.d.btnY));
      sim.step(2);
      expect(num(sim.d.prog)).toBeCloseTo(0.9, 2);
      press(sim); // one re-press is fine
      sim.step(2);
      expectWin(sim, 'resumed');
    });
    it('LOSE + NEAR: the blinking "Thử lại" during the stall cancels the payment', () => {
      const sim = new Sim('35-qr-pay');
      press(sim);
      sim.until(() => !!sim.d.stalled, 4);
      sim.tap(num(sim.d.retryX), num(sim.d.retryY), 2);
      expect(isNear(expectLose(sim, 'pay.cancel', 'retry = cancel'))).toBe(true);
    });
    it('LOSE + NEAR: panic-tapping with another finger during the stall', () => {
      const sim = new Sim('35-qr-pay');
      press(sim);
      sim.until(() => !!sim.d.stalled, 4);
      sim.tap(60, 300, 2);
      expect(sim.state).toBe('playing');
      sim.tap(300, 300, 3);
      expect(isNear(expectLose(sim, 'pay.cancel', 'panic'))).toBe(true);
    });
    it('LOSE: never holding → too slow (no hook)', () => {
      const sim = new Sim('35-qr-pay');
      sim.step(13);
      expect(noHook(expectLose(sim, 'pay.slow', 'never paid'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 36 (pack 19)
  describe('36 · Ăn Gì Hôm Nay', () => {
    const chip = (sim: Sim, i: number) => {
      const [x, y] = String(sim.d[`d${i}`]).split(',').map(Number);
      sim.tap(x, y);
    };
    const book = (sim: Sim) => sim.tap(num(sim.d.bookX), num(sim.d.bookY));
    it('WIN: pick what the latest message says and book right away', () => {
      const sim = new Sim('36-what-to-eat');
      sim.step(0.3);
      chip(sim, num(sim.d.want));
      book(sim);
      expectWin(sim, 'booked');
    });
    it('"Chốt" with nothing picked does nothing', () => {
      const sim = new Sim('36-what-to-eat');
      book(sim);
      expect(sim.state).toBe('playing');
    });
    it('LOSE: booking a dish nobody wants', () => {
      const sim = new Sim('36-what-to-eat');
      sim.step(0.3);
      const w = num(sim.d.want);
      chip(sim, (w + 1) % 4);
      book(sim);
      expect(isNear(expectLose(sim, 'food.wrong', 'wrong dish'))).toBe(false);
    });
    it('LOSE + NEAR: picked the right dish, then the group changed its mind just before "Chốt"', () => {
      const sim = new Sim('36-what-to-eat');
      chip(sim, num(sim.d.want));
      sim.until(() => num(sim.d.sinceChange) < 0.2 && num(sim.d.prevWant) === num(sim.d.selected), 4);
      book(sim);
      expect(isNear(expectLose(sim, 'food.late', 'changed just before'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 37 (pack 20)
  describe('37 · Tắt Báo Thức', () => {
    const slide = (sim: Sim, frac: number, dirSign = 1, release = true) => {
      const x = num(sim.d.knobX);
      const y = num(sim.d.knobY);
      sim.drag(x, y, x + num(sim.d.dir) * dirSign * 120 * frac + num(sim.d.dir) * dirSign * 2, y, 20, 1, release);
    };
    it('WIN: slide the knob the way its arrow points (left or right, it changes per attempt)', () => {
      const sim = new Sim('37-snooze-alarm');
      slide(sim, 1);
      expectWin(sim, 'alarm off');
    });
    it('sliding the wrong way just bounces back (louder alarm, still playing)', () => {
      const sim = new Sim('37-snooze-alarm');
      slide(sim, 0.5, -1);
      expect(sim.d).toMatchObject({ wrongWay: 1, knob: 0 });
      expect(sim.state).toBe('playing');
    });
    it('LOSE: touching the big bright snooze button', () => {
      const sim = new Sim('37-snooze-alarm');
      sim.tap(num(sim.d.snoozeX), num(sim.d.snoozeY));
      expect(isNear(expectLose(sim, 'alarm.snooze', 'snoozed'))).toBe(false);
    });
    it('LOSE + NEAR: slid 90 %, let go (it springs back), overslept', () => {
      const sim = new Sim('37-snooze-alarm');
      slide(sim, 0.9);
      sim.step(0.5);
      expect(num(sim.d.knob)).toBe(0);
      sim.step(12);
      expect(isNear(expectLose(sim, 'alarm.late', 'overslept'))).toBe(true);
    });
  });
});

describe('reset after a loss ("Thử lại ngay"): every counter back to its start', () => {
  it('32: yields / refusals', () => {
    seedRandom(4);
    const sim = new Sim('32-sticky-rice-queue');
    sim.until(() => sim.state !== 'playing', 15, () => sim.d.asking && sim.tap(num(sim.d.yesX), num(sim.d.yesY)));
    sim.settle();
    sim.retry();
    expect(sim.d).toMatchObject({ yields: 0, refusals: 0, ahead: 3, stock: 6, asking: false });
  });
  it('35: progress, stall, panic, held finger', () => {
    seedRandom(4);
    const sim = new Sim('35-qr-pay');
    sim.down(num(sim.d.btnX), num(sim.d.btnY));
    sim.until(() => !!sim.d.stalled, 4);
    sim.tap(num(sim.d.retryX), num(sim.d.retryY), 2);
    sim.settle();
    sim.retry(); // finger 1 is still physically down: the new attempt must not inherit it
    expect(sim.d).toMatchObject({ prog: 0, stalled: false, holding: false, panic: 0 });
    sim.step(1);
    expect(num(sim.d.prog)).toBe(0);
  });
  it('37: knob, best slide, wrong-way count', () => {
    seedRandom(4);
    const sim = new Sim('37-snooze-alarm');
    const x = num(sim.d.knobX);
    sim.drag(x, num(sim.d.knobY), x - num(sim.d.dir) * 60, num(sim.d.knobY), 10);
    sim.tap(num(sim.d.snoozeX), num(sim.d.snoozeY));
    sim.settle();
    sim.retry();
    expect(sim.d).toMatchObject({ knob: 0, best: 0, wrongWay: 0 });
  });
});
