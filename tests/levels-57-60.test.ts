/**
 * Content update: levels 57–60 (after 53–56). Each: WIN, a plain LOSS, a NEAR-MISS loss, its one trick, the timeout,
 * fairness guards, the main button in the thumb zone. Registration, balance, excuses, hints (thresholds + length), no
 * engine sounds and the no-leak restart also run for 57–60 in registry / hints / level-sounds tests.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { fitsLoss, lossContexts, priorityContexts } from '../src/systems/ExcuseSelector';
import { hintFor } from '../src/systems/ExcuseSystem';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { EXTRA, expectFeedback, H, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const NEW = ['57-typing-dots', '58-short-change', '59-puddle-dodge', '60-queue-number'] as const;
const num = (v: unknown) => Number(v);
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

describe('levels 57–60 as a whole', () => {
  it('registered right after 56 (play positions 57–60), 16–20 s, a mechanic each, 3 hints at 3 / 6 / 10 fails', () => {
    expect(levelRegistry.ids().slice(55, 60)).toEqual(['56-stoppage-shot', ...NEW]);
    expect(EXTRA.slice(EXTRA.indexOf('57-typing-dots'), EXTRA.indexOf('57-typing-dots') + 4)).toEqual([...NEW]);
    expect(NEW.map((id) => def(id).mechanic)).toEqual(['patience', 'rules', 'timing', 'misdirection']);
    for (const id of NEW) {
      expect(levelRegistry.indexOf(id) + 1).toBe(Number(id.slice(0, 2)));
      expect(def(id).timeLimit).toBeGreaterThanOrEqual(15);
      expect(def(id).timeLimit).toBeLessThanOrEqual(25);
      const h = def(id).strings.vi.hints;
      expect([hintFor(h, 2), hintFor(h, 3), hintFor(h, 6), hintFor(h, 10)], id).toEqual([null, h[0], h[1], h[2]]);
    }
  });
  it('excuse wiring: the 4 tricks are "fooled" bait traps; 59 (timing) feeds timing_rhythm; a near loss puts near_miss first', () => {
    for (const t of ['typing.fake', 'change.fake', 'puddle.hidden', 'ticket.wrongdesk']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toContain('bait_trap');
    }
    for (const t of ['typing.interrupt', 'change.short', 'puddle.splash', 'ticket.early', 'ticket.missed']) expect(FOOLED_TAG.test(t), t).toBe(false);
    expect(priorityContexts('puddle.splash', true, { id: '59-puddle-dodge', mechanic: 'timing' })).toEqual(['near_miss', 'timing_rhythm']);
    expect(priorityContexts('change.fake', true, { id: '58-short-change', mechanic: 'rules' })).toEqual(['near_miss', 'bait_trap']);
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ==================================================================== 57
  describe('57 · Đang Soạn Tin…', () => {
    const ID = '57-typing-dots';
    const send = (sim: Sim) => sim.tap(num(sim.d.sendX), num(sim.d.sendY));
    const arrived = (sim: Sim) => sim.until(() => sim.d.phase === 'arrived', 6);
    it('WIN: reply to both messages once they arrive (the 2nd one fakes a stop first)', () => {
      const sim = new Sim(ID);
      arrived(sim);
      send(sim);
      let paused = false;
      sim.until(() => sim.d.phase === 'arrived', 6, () => (paused ||= sim.d.phase === 'paused'));
      expect(paused).toBe(true);
      send(sim);
      expectWin(sim, 'both replied');
    });
    it('LOSE (not near): sending while the first message is still being typed', () => {
      const sim = new Sim(ID);
      sim.step(0.3);
      send(sim);
      expect(expectLose(sim, 'typing.interrupt', 'butted in').near).toBe(false);
    });
    it('LOSE + NEAR: sending a hair before the message lands', () => {
      const sim = new Sim(ID);
      sim.until(() => sim.d.phase === 'typing' && num(sim.d.left) < 0.3, 4);
      send(sim);
      expect(isNear(expectLose(sim, 'typing.interrupt', 'a hair early'))).toBe(true);
    });
    it('THE TRICK + NEAR: the dots stop on the last message; sending then', () => {
      const sim = new Sim(ID);
      arrived(sim);
      send(sim);
      sim.until(() => sim.d.phase === 'paused', 5);
      send(sim);
      expect(isNear(expectLose(sim, 'typing.fake', 'fake stop'))).toBe(true);
    });
    it('a tap while your reply is flying (gap) does nothing', () => {
      const sim = new Sim(ID);
      arrived(sim);
      send(sim);
      expect(sim.d.phase).toBe('gap');
      send(sim);
      expect([sim.state, num(sim.d.round)]).toEqual(['playing', 1]);
    });
    it('LOSE: "seen" (slow reply): near on the last message only', () => {
      const a = new Sim(ID);
      arrived(a);
      a.step(3.2);
      expect(expectLose(a, 'typing.slow', 'seen 1').near).toBe(false);
      const b = new Sim(ID);
      arrived(b);
      send(b);
      b.until(() => b.d.phase === 'arrived', 6);
      b.step(3.2);
      expect(isNear(expectLose(b, 'typing.slow', 'seen 2'))).toBe(true);
    });
    it('the button is in the thumb zone', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.sendTop)).toBeGreaterThan(H * 0.55);
    });
  });

  // ==================================================================== 58
  describe('58 · Cô Ơi Thối Thiếu', () => {
    const ID = '58-short-change';
    const take = (sim: Sim) => sim.tap(num(sim.d.takeX), num(sim.d.takeY));
    it('WIN: take it once the till says the change is complete', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.complete) > 0, 10);
      expect(num(sim.d.given)).toBe(num(sim.d.owed));
      take(sim);
      expectWin(sim, 'exact change');
    });
    it('THE TRICK + NEAR: "Đủ rồi nha!" exactly 5k short; taking it then', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.fake) > 0.1, 10);
      expect(num(sim.d.owed) - num(sim.d.given)).toBe(5);
      take(sim);
      expect(isNear(expectLose(sim, 'change.fake', 'fake done'))).toBe(true);
    });
    it('after the fake pause she goes on: one more 5k note, then "Xong!"', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.fake) > 0, 10);
      sim.until(() => num(sim.d.complete) > 0, 3);
      expect(num(sim.d.given)).toBe(num(sim.d.owed));
      expect(sim.d.notes.toString().endsWith('5')).toBe(true);
    });
    it('LOSE (not near): grabbing the first note', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.given) > 0, 3);
      take(sim);
      expect(expectLose(sim, 'change.short', 'grabbed early').near).toBe(false);
    });
    it('LOSE + NEAR: leaving the complete change on the counter', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.complete) > 0, 10);
      sim.step(2.7);
      expect(isNear(expectLose(sim, 'change.slow', 'left it'))).toBe(true);
    });
    it('the button is in the thumb zone', () => {
      expect(num(new Sim(ID).d.takeTop)).toBeGreaterThan(H * 0.55);
    });
  });

  // ==================================================================== 59
  describe('59 · Né Vũng Nước Mưa', () => {
    const ID = '59-puddle-dodge';
    const go = (sim: Sim, target: number) => {
      while (num(sim.d.lane) < target) sim.tap(num(sim.d.rightX), num(sim.d.btnY));
      while (num(sim.d.lane) > target) sim.tap(num(sim.d.leftX), num(sim.d.btnY));
    };
    /** play safely until `rowsLeft` rows remain (a dry lane: empty "0" or dry leaves "2") */
    const drive = (sim: Sim, pick: (row: string, r: number) => number | null, max = 18) => {
      sim.until(() => sim.state !== 'playing' || sim.outcome !== null, max, () => {
        const row = String(sim.d.next);
        if (!row || num(sim.d.nextIn) > 0.45) return;
        const want = pick(row, num(sim.d.passed));
        if (want !== null) go(sim, want);
      });
    };
    const safe = (row: string) => [...row].findIndex((c) => c === '0' || c === '2');
    it('the course: every row has a dry lane; dry leaves are sometimes the only way; hidden puddles from row 6', () => {
      const sim = new Sim(ID);
      const rows = String(sim.d.course).split('|');
      expect(rows).toHaveLength(10);
      rows.forEach((r, i) => {
        expect(/[02]/.test(r), r).toBe(true);
        if (i < 5) expect(r).not.toContain('3');
      });
      expect(rows.slice(5).some((r) => r.includes('3'))).toBe(true);
    });
    it('WIN: always take a dry lane (incl. dry leaves)', () => {
      const sim = new Sim(ID);
      drive(sim, (row) => safe(row));
      expectWin(sim, 'dry shoes');
    });
    it('THE TRICK: running into rippling leaves (a puddle underneath) → lose', () => {
      const sim = new Sim(ID);
      drive(sim, (row) => (row.includes('3') ? row.indexOf('3') : safe(row)));
      const o = expectLose(sim, 'puddle.hidden', 'hidden puddle');
      expect(FOOLED_TAG.test(o.reason.tag)).toBe(true);
    });
    it('LOSE + NEAR: a splash on the last 2 rows; LOSE (not near): a splash on the first row', () => {
      const a = new Sim(ID);
      drive(a, (row, r) => (r >= 8 && row.includes('1') ? row.indexOf('1') : safe(row)));
      a.settle(1.2);
      expect(['puddle.splash', 'puddle.hidden']).toContain((a.outcome as Lose).reason.tag);
      expect(isNear(a.outcome as Lose)).toBe(true);
      const b = new Sim(ID);
      drive(b, (row) => (row.includes('1') ? row.indexOf('1') : safe(row)));
      expect(expectLose(b, 'puddle.splash', 'first splash').near).toBe(false);
    });
    it('the ◀ ▶ buttons are in the thumb zone', () => {
      expect(num(new Sim(ID).d.btnTop)).toBeGreaterThan(H * 0.55);
    });
  });

  // ==================================================================== 60
  describe('60 · Bốc Số Chờ Gọi', () => {
    const ID = '60-queue-number';
    const go = (sim: Sim) => sim.tap(num(sim.d.goX), num(sim.d.goY));
    it('WIN: tap when counter A shows your number', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.a) === num(sim.d.mine), 10);
      go(sim);
      expectWin(sim, 'my turn');
    });
    it('THE TRICK: counter B calls your number first (A still 3 below), tapping then → lose', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.b) === num(sim.d.mine), 6);
      expect(num(sim.d.mine) - num(sim.d.a)).toBe(3);
      go(sim);
      expect(expectLose(sim, 'ticket.wrongdesk', 'desk B').near).toBe(false);
    });
    it('LOSE + NEAR: one number early on counter A', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.a) === num(sim.d.mine) - 1, 10);
      go(sim);
      expect(isNear(expectLose(sim, 'ticket.early', 'one early'))).toBe(true);
    });
    it('LOSE + NEAR: letting your number pass; a tap just as it moves on still counts (grace)', () => {
      const a = new Sim(ID);
      a.until(() => num(a.d.a) === num(a.d.mine) + 1, 10);
      a.step(0.3);
      expect(isNear(expectLose(a, 'ticket.missed', 'missed'))).toBe(true);
      const b = new Sim(ID);
      b.until(() => num(b.d.a) === num(b.d.mine) + 1, 10);
      expect(num(b.d.sinceMine)).toBeLessThan(0.1);
      go(b);
      expectWin(b, 'grace');
    });
    it('the button is in the thumb zone', () => {
      expect(num(new Sim(ID).d.goTop)).toBeGreaterThan(H * 0.55);
    });
  });
});
