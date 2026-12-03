/**
 * Extra pack 2 (levels 46–50, two mechanics each) + the MINI-BOSS (51, 3 phases), after the grand finale.
 * Each level: WIN, plain LOSS, NEAR-MISS loss (near + "Gỡ gạc ngay"), timeout, and its own trick; the mini-boss:
 * every phase transition (announced, budget per phase, taps ignored during the banner) and a loss in each phase.
 * Registration, balance, excuses, hints / pity lines and the no-leak restart: tests/registry.test.ts.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { hintFor } from '../src/systems/ExcuseSystem';
import { fitsLoss, isMultiPhaseBoss, lossContexts, priorityContexts } from '../src/systems/ExcuseSelector';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { TWIST_LEVELS } from '../src/systems/Titles';
import { expectFeedback, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);
const xy = (v: unknown) => String(v).split(',').map(Number) as [number, number];
type Lose = Extract<Outcome, { kind: 'lose' }>;
const PACK2 = ['46-wink-shuffle', '47-steady-hold', '48-offbeat-countdown', '49-lane-switch', '50-thinking-button', '51-gate-guard'] as const;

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

describe('pack 2 + mini-boss as a whole', () => {
  it('registered in order as 46–51, right after pack 1 (41–45); 15–30 s; 3 hints that unlock at 3 / 6 / 10 fails', () => {
    expect(levelRegistry.ids().slice(45, 51)).toEqual([...PACK2]);
    for (const id of PACK2) {
      const d = levelRegistry.list().find((x) => x.id === id)!;
      expect(d.timeLimit, id).toBeGreaterThanOrEqual(14);
      expect(d.timeLimit, id).toBeLessThanOrEqual(30);
      const h = d.strings.vi.hints;
      expect(h, id).toHaveLength(3);
      expect([hintFor(h, 2), hintFor(h, 3), hintFor(h, 6), hintFor(h, 10)], id).toEqual([null, h[0], h[1], h[2]]);
    }
    expect(levelRegistry.list().find((d) => d.id === '51-gate-guard')!.mechanic).toBe('mixed');
  });
  it('excuse wiring: baits are "fooled" traps, the mini-boss feeds multi_phase_boss (+ near_miss on a near loss), 48 feeds timing_rhythm', () => {
    for (const t of ['wink.bait', 'steady.bait', 'think.bait', 'guard.p2.bait']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toContain('bait_trap');
    }
    const boss = { id: '51-gate-guard', mechanic: 'mixed' };
    for (const t of ['guard.p1.wrong', 'guard.p2.bait', 'guard.p3.bonk', 'guard.p3.late']) expect(isMultiPhaseBoss(t, boss), t).toBe(true);
    expect(priorityContexts('guard.p3.bonk', true, boss)).toEqual(['near_miss', 'multi_phase_boss']);
    expect(lossContexts('count.early', false, { id: '48-offbeat-countdown', mechanic: 'timing' })).toContain('timing_rhythm');
    expect(TWIST_LEVELS).toContain('51-gate-guard'); // clearing it counts for "Kẻ Phản Kháng Quy Luật"
  });
});

describe('level 41 fix: a cancelled touch never fires a button', () => {
  it('app switch / lost focus while holding "Báo lại" → no press, no loss', () => {
    seedRandom(3);
    const sim = new Sim('41-alarm-swap');
    sim.step(0.3);
    sim.down(num(sim.d.snoozeX), num(sim.d.snoozeY));
    sim.step(0.1);
    sim.input.release(); // what Game / Input do on visibilitychange / blur
    sim.step(0.3);
    expect(sim.state).toBe('playing');
    expect(sim.d.holding).toBe(false);
  });
});

describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ------------------------------------------------------------------ 46
  describe('46 · Nháy Mắt Đổi Chỗ', () => {
    const cupX = (sim: Sim, slot: number) => num(sim.d[`x${slot}`]);
    const toPick = (sim: Sim) => sim.until(() => sim.d.phase === 'pick', 8);
    it('WIN: track the cat through every swap', () => {
      const sim = new Sim('46-wink-shuffle');
      expect(toPick(sim)).toBe(true);
      expect(num(sim.d.swapsDone)).toBe(6);
      sim.tap(cupX(sim, num(sim.d.catSlot)), num(sim.d.cupY));
      expectWin(sim, 'found the cat');
    });
    it('cups cannot be picked while the cat shows or the cups swap', () => {
      const sim = new Sim('46-wink-shuffle');
      for (const p of ['show', 'shuffle']) {
        sim.until(() => sim.d.phase === p, 3);
        for (let i = 0; i < 4; i++) sim.tap(cupX(sim, i), num(sim.d.cupY));
        expect(sim.state).toBe('playing');
      }
    });
    it('the last swap always moves the cat', () => {
      const sim = new Sim('46-wink-shuffle');
      toPick(sim);
      expect(num(sim.d.prevCatSlot)).not.toBe(num(sim.d.catSlot));
    });
    it('LOSE + NEAR: the cup where the cat was right before the LAST swap', () => {
      const sim = new Sim('46-wink-shuffle');
      toPick(sim);
      sim.tap(cupX(sim, num(sim.d.prevCatSlot)), num(sim.d.cupY));
      expect(isNear(expectLose(sim, 'wink.wrong', 'fooled by the last swap'))).toBe(true);
    });
    it('LOSE: a plainly wrong cup', () => {
      const sim = new Sim('46-wink-shuffle');
      toPick(sim);
      const other = [0, 1, 2, 3].find((i) => i !== num(sim.d.catSlot) && i !== num(sim.d.prevCatSlot) && i !== num(sim.d.baitSlot))!;
      sim.tap(cupX(sim, other), num(sim.d.cupY));
      expect(notNear(expectLose(sim, 'wink.wrong', 'wrong cup'))).toBe(true);
    });
    it('LOSE: the wiggling "Meo~" bait cup', () => {
      const sim = new Sim('46-wink-shuffle');
      toPick(sim);
      sim.step(0.7);
      sim.tap(cupX(sim, num(sim.d.baitSlot)), num(sim.d.cupY));
      expect(notNear(expectLose(sim, 'wink.bait', 'bait'))).toBe(true);
    });
    it('LOSE: no pick in time', () => {
      const sim = new Sim('46-wink-shuffle');
      sim.step(20);
      expectLose(sim, 'wink.slow', 'too slow');
    });
  });

  // ------------------------------------------------------------------ 47
  describe('47 · Giữ Tay Đừng Rung', () => {
    const hold = (sim: Sim) => sim.down(num(sim.d.glassX), num(sim.d.glassY));
    const note = (sim: Sim) => sim.tap(num(sim.d.noteBtnX), num(sim.d.noteBtnY), 2);
    it('WIN: hold still through all three fake notifications', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      const seen = new Set<number>();
      sim.until(() => sim.state !== 'playing', 6, () => num(sim.d.note) >= 0 && seen.add(num(sim.d.note)));
      expect([...seen].sort()).toEqual([0, 1, 2]);
      expectWin(sim, 'held still');
    });
    it('letting go = put down: the bar starts over and the notifications come back (no loss); a system release too', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      sim.until(() => num(sim.d.shown) >= 1, 3);
      sim.up(num(sim.d.glassX), num(sim.d.glassY));
      expect(sim.state).toBe('playing');
      expect([num(sim.d.prog), num(sim.d.shown)]).toEqual([0, 0]);
      hold(sim);
      sim.step(1.5);
      sim.input.release(); // app switch
      expect(sim.state).toBe('playing');
      expect(num(sim.d.prog)).toBe(0);
    });
    it('LOSE + NEAR: answering the fake call right before the end', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      sim.until(() => num(sim.d.note) === 2, 6);
      note(sim);
      expect(isNear(expectLose(sim, 'steady.bait', 'answered'))).toBe(true);
    });
    it('LOSE: tapping the first notification (plain loss)', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      sim.until(() => num(sim.d.note) === 0, 3);
      note(sim);
      expect(notNear(expectLose(sim, 'steady.bait', 'plugged in'))).toBe(true);
    });
    it('LOSE + NEAR: the finger slides off at 90 % → spilled', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      sim.until(() => num(sim.d.prog) >= 0.9, 6);
      sim.move(num(sim.d.glassX) + 40, num(sim.d.glassY));
      expect(isNear(expectLose(sim, 'steady.spill', 'spilled'))).toBe(true);
    });
    it('a small wobble (< 22 px) is fine', () => {
      const sim = new Sim('47-steady-hold');
      hold(sim);
      sim.step(0.5);
      sim.move(num(sim.d.glassX) + 12, num(sim.d.glassY) - 10);
      sim.step(0.5);
      expect(sim.state).toBe('playing');
    });
    it('LOSE: never picking the glass up', () => {
      const sim = new Sim('47-steady-hold');
      sim.step(18.2);
      expect(notNear(expectLose(sim, 'steady.slow', 'never held'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 48
  describe('48 · Đếm Ngược Lệch Pha', () => {
    const atZero = (sim: Sim, lead = 0.02) => sim.until(() => num(sim.d.t) >= num(sim.d.zeroAt) - lead, 8);
    it('WIN: two rounds, each tap right on 0 (the tempo flips direction between rounds)', () => {
      const sim = new Sim('48-offbeat-countdown');
      const fast1 = sim.d.fast;
      atZero(sim);
      sim.tap(180, 400);
      expect(num(sim.d.round)).toBe(1);
      expect(sim.d.fast).toBe(!fast1);
      atZero(sim);
      sim.tap(180, 400);
      expectWin(sim, 'both rounds');
    });
    it('taps during "Sẵn sàng" do nothing', () => {
      const sim = new Sim('48-offbeat-countdown');
      sim.step(0.3);
      sim.tap(180, 400);
      expect(sim.state).toBe('playing');
    });
    it('LOSE + NEAR: a little early (the old rhythm in your head)', () => {
      const sim = new Sim('48-offbeat-countdown');
      atZero(sim, 0.35);
      sim.tap(180, 400);
      expect(isNear(expectLose(sim, 'count.early', 'early'))).toBe(true);
    });
    it('LOSE: way too early in round 1 (plain loss)', () => {
      const sim = new Sim('48-offbeat-countdown');
      sim.until(() => num(sim.d.t) >= 0.2, 2);
      sim.tap(180, 400);
      expect(notNear(expectLose(sim, 'count.early', 'at 5'))).toBe(true);
    });
    it('LOSE + NEAR: any miss in round 2', () => {
      const sim = new Sim('48-offbeat-countdown');
      atZero(sim);
      sim.tap(180, 400);
      sim.until(() => num(sim.d.t) >= 0.2, 2);
      sim.tap(180, 400);
      expect(isNear(expectLose(sim, 'count.early', 'round 2'))).toBe(true);
    });
    it('LOSE: no tap at all → late', () => {
      const sim = new Sim('48-offbeat-countdown');
      sim.step(8);
      expect(notNear(expectLose(sim, 'count.late', 'no tap'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 49
  describe('49 · Hàng Chờ Đổi Làn', () => {
    const lanes = (sim: Sim) => {
      const len = String(sim.d.len).split(',').map(Number);
      const per = String(sim.d.per).split(',').map(Number);
      return [0, 1, 2].map((i) => ({ i, len: len[i], per: per[i] }));
    };
    const tapLane = (sim: Sim, i: number) => sim.tap(num(sim.d[`x${i}`]), num(sim.d.laneY));
    it('WIN: on the coupon warning, switch to the quickest other lane', () => {
      const sim = new Sim('49-lane-switch');
      sim.until(() => !!sim.d.warning, 5);
      const best = lanes(sim)
        .filter((l) => l.i !== num(sim.d.stallLane))
        .sort((a, b) => (a.len + 1) * a.per - (b.len + 1) * b.per)[0];
      tapLane(sim, best.i);
      expect(num(sim.d.lane)).toBe(best.i);
      sim.step(12);
      expectWin(sim, 'served');
    });
    it('switching puts you at the back of the new lane; the stall hits the lane you are in', () => {
      const sim = new Sim('49-lane-switch');
      sim.step(0.3);
      const target = num(sim.d.lane) === 0 ? 2 : 0;
      const len = lanes(sim)[target].len;
      tapLane(sim, target);
      expect(num(sim.d.lane)).toBe(target);
      expect(num(sim.d.ahead)).toBe(len);
      sim.until(() => num(sim.d.stallLane) >= 0, 5);
      expect(num(sim.d.stallLane)).toBe(target);
    });
    it('LOSE: staying put in the stalled lane runs out the clock (near iff 0–1 people were left)', () => {
      const sim = new Sim('49-lane-switch');
      sim.step(14.2);
      const ahead = num(sim.d.ahead);
      const o = expectLose(sim, 'lane.slow', 'stuck');
      expect(isNear(o)).toBe(ahead <= 1);
    });
  });

  // ------------------------------------------------------------------ 50
  describe('50 · Nút Thật Biết Nghĩ', () => {
    const hitWhenThinking = (sim: Sim, hits: number) => {
      sim.until(() => num(sim.d.hits) >= hits || sim.state !== 'playing', 18, () => {
        if (sim.d.thinking) sim.tap(num(sim.d.rx), num(sim.d.ry));
      });
    };
    /** a bait not overlapping the real button */
    const tapBait = (sim: Sim) => {
      sim.until(() => [sim.d.b0, sim.d.b1].some((b) => Math.hypot(xy(b)[0] - num(sim.d.rx), xy(b)[1] - num(sim.d.ry)) > 120), 3);
      const b = [sim.d.b0, sim.d.b1].map(xy).find(([x, y]) => Math.hypot(x - num(sim.d.rx), y - num(sim.d.ry)) > 120)!;
      sim.tap(b[0], b[1]);
    };
    it('WIN: 3 taps, each while it is thinking (🤔); its pauses get shorter after each hit', () => {
      const sim = new Sim('50-thinking-button');
      const t0 = num(sim.d.think);
      hitWhenThinking(sim, 1);
      expect(num(sim.d.think)).toBeLessThan(t0);
      hitWhenThinking(sim, 3);
      expectWin(sim, '3 hits');
    });
    it('tapping it while it moves: it dodges (no loss, no hit)', () => {
      const sim = new Sim('50-thinking-button');
      sim.step(0.2);
      expect(sim.d.thinking).toBe(false);
      sim.tap(num(sim.d.rx), num(sim.d.ry));
      expect([num(sim.d.dodges), num(sim.d.hits), sim.state]).toEqual([1, 0, 'playing']);
    });
    it('LOSE + NEAR: a bait with only one hit left', () => {
      const sim = new Sim('50-thinking-button');
      hitWhenThinking(sim, 2);
      tapBait(sim);
      expect(isNear(expectLose(sim, 'think.bait', 'bait at 2/3'))).toBe(true);
    });
    it('LOSE: a bait right away (plain loss)', () => {
      const sim = new Sim('50-thinking-button');
      tapBait(sim);
      expect(notNear(expectLose(sim, 'think.bait', 'bait at 0/3'))).toBe(true);
    });
    it('LOSE: never hitting it', () => {
      const sim = new Sim('50-thinking-button');
      sim.step(20.2);
      expect(notNear(expectLose(sim, 'think.slow', 'too slow'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 51 mini-boss
  describe('51 · MINI-BOSS Bác Bảo Vệ Gác Cổng', () => {
    const sw = (sim: Sim, i: number) => sim.tap(...xy(sim.d[`s${i}`]));
    const pastFlash = (sim: Sim) => sim.until(() => num(sim.d.flash) === 0, 2);
    const p1 = (sim: Sim) => {
      pastFlash(sim);
      for (let k = 0; k < 3; k++) {
        sim.until(() => num(sim.d.lock) === 0, 1); // the 0.2 s lock after each right answer
        sw(sim, num(sim.d.word));
      }
    };
    const p2 = (sim: Sim) => {
      pastFlash(sim);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.until(() => num(sim.d.phase) === 2, 4);
      sim.up(num(sim.d.signX), num(sim.d.signY));
    };
    const run = (sim: Sim) => {
      sim.until(() => sim.d.arm === 'up', 5);
      sim.tap(num(sim.d.runX), num(sim.d.runY));
    };
    it('phase transitions: P1 → P2 → P3 → home, each announced (banner, taps ignored), each with its own budget', () => {
      const sim = new Sim('51-gate-guard');
      expect([num(sim.d.phase), num(sim.d.flash) > 0]).toEqual([0, true]);
      sw(sim, num(sim.d.word)); // during the banner: ignored
      expect(num(sim.d.answers)).toBe(0);
      p1(sim);
      expect([num(sim.d.phase), num(sim.d.flash) > 0, num(sim.d.phaseT)]).toEqual([1, true, 0]);
      p2(sim);
      expect([num(sim.d.phase), num(sim.d.flash) > 0, num(sim.d.phaseT)]).toEqual([2, true, 0]);
      pastFlash(sim);
      run(sim);
      expect(num(sim.d.runs)).toBe(1);
      run(sim);
      expectWin(sim, 'home');
    });
    it('P1: the word changes on a beat and its ink never matches it', () => {
      const sim = new Sim('51-gate-guard');
      pastFlash(sim);
      const seen: string[] = [];
      sim.until(() => sim.time > 6, 7, () => {
        expect(num(sim.d.ink)).not.toBe(num(sim.d.word));
        seen.push(`${sim.d.word}`);
      });
      expect(new Set(seen).size).toBeGreaterThan(1);
    });
    it('LOSE: P1 tapping the INK colour instead of the word (plain loss)', () => {
      const sim = new Sim('51-gate-guard');
      pastFlash(sim);
      sw(sim, num(sim.d.ink));
      expect(notNear(expectLose(sim, 'guard.p1.wrong', 'by ink'))).toBe(true);
    });
    it('LOSE: P1 budget runs out', () => {
      const sim = new Sim('51-gate-guard');
      sim.step(10.2);
      expect(notNear(expectLose(sim, 'guard.p1.late', 'P1 late'))).toBe(true);
    });
    it('P2: letting go only starts the signature over', () => {
      const sim = new Sim('51-gate-guard');
      p1(sim);
      pastFlash(sim);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.step(1);
      sim.up(num(sim.d.signX), num(sim.d.signY));
      expect([num(sim.d.sign), sim.state]).toEqual([0, 'playing']);
    });
    it('LOSE + NEAR: P2 apologising after the shout (the "XIN LỖI BÁC" bait)', () => {
      const sim = new Sim('51-gate-guard');
      p1(sim);
      pastFlash(sim);
      sim.down(num(sim.d.signX), num(sim.d.signY));
      sim.until(() => !!sim.d.shouted, 3);
      sim.tap(num(sim.d.sorryX), num(sim.d.sorryY), 2);
      expect(isNear(expectLose(sim, 'guard.p2.bait', 'apologised'))).toBe(true);
    });
    it('LOSE + NEAR: P3 running into the barrier on its half-way fake-out (after the 1st run)', () => {
      const sim = new Sim('51-gate-guard');
      p1(sim);
      p2(sim);
      pastFlash(sim);
      run(sim);
      sim.until(() => sim.d.arm === 'fake' && num(sim.d.lift) > 0.3, 4);
      sim.tap(num(sim.d.runX), num(sim.d.runY));
      expect(isNear(expectLose(sim, 'guard.p3.bonk', 'fake-out'))).toBe(true);
    });
    it('LOSE + NEAR: P3 budget runs out at the gate', () => {
      const sim = new Sim('51-gate-guard');
      p1(sim);
      p2(sim);
      sim.step(14);
      expect(isNear(expectLose(sim, 'guard.p3.late', 'P3 late'))).toBe(true);
    });
  });
});

describe('49: the "so close" queue happens for real', () => {
  it('over 10 seeds, staying put ends 0–1 person from the cashier at least a few times (always near then)', () => {
    let near = 0;
    for (let seed = 1; seed <= 10; seed++) {
      seedRandom(seed);
      const sim = new Sim('49-lane-switch');
      sim.step(14.2);
      sim.settle(1.2);
      const o = sim.outcome as Lose;
      if (num(sim.d.ahead) <= 1) {
        expect(o.near, `seed ${seed}`).toBe(true);
        near++;
      }
    }
    expect(near).toBeGreaterThanOrEqual(3);
  });
});
