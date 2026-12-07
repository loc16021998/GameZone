/**
 * Level 52 "Ảo Thuật Gia Lắm Chiêu": the misdirection boss closing extra pack 2 (46–51).
 *   - registry: right after the mini-boss 51, valid metadata, the earlier levels untouched
 *   - every phase: its decoy fools the hasty, its true signal never lies, transitions are announced and clean
 *   - win, plain losses, near misses late in the boss, excuses from the right priority groups, hints by fail count
 *   - fairness: REACT (a bait that just appeared never punishes), LOCK / one score per ring close, no stuck hold,
 *     a cancelled touch is never a release
 *   - no leak: listeners gone after stop, a retry is identical to the first attempt
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { isBankExcuse } from '../src/data/excuseBank';
import { LevelRegistry, levelRegistry } from '../src/levels/LevelRegistry';
import { BALANCE } from '../src/levels/balance';
import { hintFor, hintThresholds } from '../src/systems/ExcuseSystem';
import { fitsLoss, isMultiPhaseBoss, priorityContexts } from '../src/systems/ExcuseSelector';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { TWIST_LEVELS } from '../src/systems/Titles';
import { EXTRA, expectFeedback, H, PACK, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const W = 360;
const ID = '52-magic-show';
const num = (v: unknown) => Number(v);
const xy = (v: unknown) => String(v).split(',').map(Number) as [number, number];
type Lose = Extract<Outcome, { kind: 'lose' }>;
const def = () => levelRegistry.list().find((d) => d.id === ID)!;
const T = () => def().tune as Record<string, number>;
const LVL = { id: ID, mechanic: 'misdirection' };

// ---------------------------------------------------------------- drivers
const pastFlash = (sim: Sim) => sim.until(() => num(sim.d.flash) === 0, 2);
const card = (sim: Sim, i: number) => sim.tap(...xy(sim.d[`c${i}`]));
const pick = (sim: Sim) => {
  sim.until(() => num(sim.d.lock) === 0, 1);
  card(sim, num(sim.d.real));
};
const toP2 = (sim: Sim) => {
  pastFlash(sim);
  for (let k = 0; k < 3; k++) pick(sim);
  pastFlash(sim);
};
const hold = (sim: Sim) => sim.down(num(sim.d.holdX), num(sim.d.holdY));
const letGo = (sim: Sim) => sim.up(num(sim.d.holdX), num(sim.d.holdY));
const toP3 = (sim: Sim) => {
  toP2(sim);
  hold(sim);
  sim.until(() => num(sim.d.rabbit) > 0, 4);
  letGo(sim);
  pastFlash(sim);
};
const box = (sim: Sim) => sim.tap(num(sim.d.boxX), num(sim.d.boxY));
/** tap the box right as the ring closes */
const onBeat = (sim: Sim) => {
  sim.until(() => num(sim.d.lock) === 0 && num(sim.d.toClose) < 0.05, 3);
  box(sim);
};
const settled = (sim: Sim) => {
  sim.settle(1.2);
  return sim.outcome;
};
const lost = (sim: Sim, tag: string) => {
  const o = settled(sim) as Lose;
  expect(o?.kind, `state ${sim.state} ${JSON.stringify(sim.d)}`).toBe('lose');
  expect(o.reason.tag).toBe(tag);
  expect(fitsLoss(o.excuse, o.reason.tag, o.near, LVL), `${o.excuse.tag} for ${o.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return o;
};
const isNear = (o: Lose) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;

beforeEach(() => setMultiTouch(5));

// ====================================================================== registry & wiring
describe('registry: the boss closing 46–51', () => {
  it('registered right after the mini-boss 51 (play position 52), the 51 levels before it untouched', () => {
    const ids = levelRegistry.ids();
    expect(ids[50]).toBe('51-gate-guard');
    expect(ids[51]).toBe(ID);
    expect(levelRegistry.indexOf(ID)).toBe(51);
    expect(ids.slice(17)).toEqual([...PACK, ...EXTRA]);
    expect(EXTRA[EXTRA.indexOf(ID) - 1]).toBe('51-gate-guard');
  });
  it('valid metadata: validator clean, misdirection, 28 s from balance.ts, banners + budgets fit the time limit', () => {
    const d = def();
    expect(LevelRegistry.validate(d)).toEqual([]);
    expect(d.mechanic).toBe('misdirection');
    expect(d.timeLimit).toBe(28);
    expect(BALANCE[ID].timeLimit).toBe(28);
    const t = T();
    expect(t.B1 + t.B2 + t.B3 + 3 * t.FLASH).toBeLessThanOrEqual(d.timeLimit);
    expect(t.B1 + t.B2 + t.B3).toBeGreaterThanOrEqual(20); // a 20–30 s boss
    expect(t.LOCK).toBeGreaterThan(t.REACT);
    expect(t.POPUP_T).toBeGreaterThan(t.BEAT); // the fake victory always overlaps the last ring close
    for (const l of ['vi', 'en'] as const) {
      expect(d.strings[l].hints).toHaveLength(3);
      expect(d.pity?.[l]).toHaveLength(3);
      expect((d.strings[l] as unknown as { rules: string[] }).rules).toHaveLength(3);
    }
  });
  it('excuse wiring: the 3 decoys are "fooled" bait traps; every tag feeds multi_phase_boss; a near loss puts near_miss first', () => {
    for (const t of ['magic.p1.label', 'magic.p2.fake', 'magic.p3.fakewin']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(priorityContexts(t, false, LVL), t).toEqual(['multi_phase_boss', 'bait_trap']);
    }
    for (const t of ['magic.p1.label', 'magic.p1.late', 'magic.p2.fake', 'magic.p2.late', 'magic.p3.offbeat', 'magic.p3.fakewin', 'magic.p3.late'])
      expect(isMultiPhaseBoss(t), t).toBe(true);
    expect(priorityContexts('magic.p3.fakewin', true, LVL)).toEqual(['near_miss', 'multi_phase_boss', 'bait_trap']);
    expect(priorityContexts('magic.p3.offbeat', true, LVL)).toEqual(['near_miss', 'multi_phase_boss', 'timing_rhythm']);
    expect(TWIST_LEVELS).toContain(ID); // clearing it counts for "Kẻ Phản Kháng Quy Luật"
  });
  it('hints follow the fail count, earlier on a boss (an attempt is ~30 s): none before 2, then vague → clearer at 2 / 4 / 7', () => {
    const at = hintThresholds(ID);
    expect(at).toEqual([2, 4, 7]);
    for (const l of ['vi', 'en'] as const) {
      const h = def().strings[l].hints;
      expect([0, 1, 2, 4, 7, 50].map((f) => hintFor(h, f, at))).toEqual([null, null, h[0], h[1], h[2], h[2]]);
    }
    const [h1, h2, h3] = def().strings.vi.hints;
    expect(h1).not.toMatch(/⭐|thỏ|vòng/i); // the 1st one only points at "a small sign"
    expect(h2).toMatch(/⭐|sao/); // the 2nd: phases 1–2
    expect(h3).toMatch(/VÒNG/); // the 3rd: phase 3
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ==================================================================== the whole boss
  it('WIN: real card ×3 → let go on the rabbit → 3 hits on the ring, ignoring the fake trophy', () => {
    const sim = new Sim(ID);
    expect([num(sim.d.phase), num(sim.d.flash) > 0]).toEqual([0, true]);
    toP2(sim);
    expect(num(sim.d.phase)).toBe(1);
    toP3(sim);
    expect(num(sim.d.phase)).toBe(2);
    onBeat(sim);
    onBeat(sim);
    sim.until(() => num(sim.d.popup) > 0, 1);
    expect(num(sim.d.popup)).toBeGreaterThan(0); // the fake victory shows…
    onBeat(sim); // …the ring still tells the truth
    expect(settled(sim)?.kind).toBe('win');
    expectFeedback(sim);
  });
  it('phase transitions: every banner is full, its budget waits, taps meanwhile are ignored, the new phase starts clean', () => {
    const sim = new Sim(ID);
    sim.step(0.5);
    for (let i = 0; i < 3; i++) card(sim, i); // during the banner: nothing (not even a wrong card)
    expect([num(sim.d.picks), num(sim.d.phaseT), sim.state]).toEqual([0, 0, 'playing']);
    pastFlash(sim);
    for (let k = 0; k < 3; k++) pick(sim);
    expect([num(sim.d.phase), num(sim.d.flash)]).toEqual([1, 1.1]);
    sim.step(0.6);
    expect([num(sim.d.phaseT), num(sim.d.prog)]).toEqual([0, 0]);
    pastFlash(sim);
    hold(sim);
    sim.until(() => num(sim.d.rabbit) > 0, 4);
    letGo(sim);
    expect(num(sim.d.phase)).toBe(2);
    expect([num(sim.d.lock), sim.d.holding, num(sim.d.beatN), num(sim.d.hits), num(sim.d.popup)]).toEqual([0, false, 0, 0, 0]);
    sim.step(0.5);
    expect(num(sim.d.beatT)).toBe(0); // the ring waits for the banner too
  });

  // ==================================================================== P1 fake labels
  describe('P1 · fake labels, the corner ⭐ never lies', () => {
    it('the "CHỌN TÔI" label and the sparkle are always on the two decoys, never on the real card; the label hops', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      const spots = new Set<number>();
      sim.until(() => sim.time > 4, 5, () => {
        const [r, l, g] = [num(sim.d.real), num(sim.d.labelOn), num(sim.d.glowOn)];
        expect(new Set([r, l, g]).size).toBe(3);
        spots.add(l);
      });
      expect(spots.size).toBe(2);
    });
    it('LOSE (not near): trusting the label', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      card(sim, num(sim.d.labelOn));
      expect(lost(sim, 'magic.p1.label').near).toBe(false);
    });
    it('LOSE on the last pick too ("⭐ LÁ THẬT" floats above a decoy): still not a near miss this early', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      pick(sim);
      pick(sim);
      sim.until(() => num(sim.d.lock) === 0, 1);
      card(sim, num(sim.d.labelOn));
      expect(lost(sim, 'magic.p1.label').near).toBe(false);
    });
    it('a double-tap right after a right pick does nothing (lock), even on the re-dealt cards', () => {
      const sim = new Sim(ID);
      pastFlash(sim);
      pick(sim);
      for (let i = 0; i < 3; i++) card(sim, i);
      expect([num(sim.d.picks), sim.state]).toEqual([1, 'playing']);
    });
    it('cards: 92 px, centred, on screen, lower half; a tap in the gap between two cards does nothing', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.cardLeft) + num(sim.d.cardRight)).toBe(W);
      expect(num(sim.d.cardLeft)).toBeGreaterThanOrEqual(16);
      expect(num(sim.d.cardTop)).toBeGreaterThan(H * 0.55);
      pastFlash(sim);
      const [x0, y] = xy(sim.d.c0);
      const [x1] = xy(sim.d.c1);
      sim.tap((x0 + x1) / 2, y);
      expect([num(sim.d.picks), sim.state]).toEqual([0, 'playing']);
    });
    it('LOSE (not near): the P1 budget runs out', () => {
      const sim = new Sim(ID);
      sim.step(T().FLASH + T().B1 + 0.2);
      expect(lost(sim, 'magic.p1.late').near).toBe(false);
    });
  });

  // ==================================================================== P2 fake TA-DA
  describe('P2 · fake "TA-DA", only the rabbit is real', () => {
    it('letting go with no fake showing only empties the hat (never a loss)', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.step(0.4);
      letGo(sim);
      expect([num(sim.d.prog), sim.state]).toEqual([0, 'playing']);
    });
    it('the fakes come at 45 % and 80 %, with no rabbit and the button still "GIỮ"', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.fakeT) > 0, 3);
      expect(num(sim.d.prog)).toBeCloseTo(T().FAKE_1, 1);
      expect(num(sim.d.rabbit)).toBe(0);
      sim.until(() => num(sim.d.fakeShown) === 2, 3);
      expect(num(sim.d.prog)).toBeCloseTo(T().FAKE_2, 1);
      expect(num(sim.d.rabbit)).toBe(0);
    });
    it('LOSE (not near): letting go on the 1st fake TA-DA', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.fakeT) >= 0.3, 3);
      letGo(sim);
      expect(lost(sim, 'magic.p2.fake').near).toBe(false);
    });
    it('LOSE + NEAR: letting go on the 2nd fake (80 %), excuse from the level / near_miss / multi_phase_boss / bait_trap', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.fakeShown) === 2 && num(sim.d.fakeT) >= 0.3, 4);
      letGo(sim);
      const o = lost(sim, 'magic.p2.fake');
      expect(isNear(o)).toBe(true);
      expect(o.excuse.tag.startsWith('magic') || (isBankExcuse(o.excuse) && o.excuse.tags.some((t) => ['near_miss', 'multi_phase_boss', 'bait_trap'].includes(t)))).toBe(true);
    });
    it('REACT: letting go in the first instant of a fake is not "falling for it" (the hat just empties)', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.fakeT) > 0, 3);
      expect(num(sim.d.fakeT)).toBeLessThan(T().REACT);
      letGo(sim);
      expect([num(sim.d.prog), sim.state]).toEqual([0, 'playing']);
    });
    it('holding on after the rabbit: it hides again (bar back to 60 %), never a loss', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.rabbit) > 0, 4);
      sim.until(() => num(sim.d.rabbit) === 0, T().RABBIT_T + 0.2);
      expect([num(sim.d.phase), sim.state]).toEqual([1, 'playing']);
      expect(num(sim.d.prog)).toBeGreaterThanOrEqual(0.6);
      expect(num(sim.d.prog)).toBeLessThan(0.62); // back to 60 % (still held: it refills from there)
    });
    it('a cancelled touch (app switch) during a fake is never a loss; during the rabbit it is never a free pass', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.until(() => num(sim.d.fakeT) >= 0.3, 3);
      sim.input.release();
      sim.step(0.1);
      expect([sim.state, num(sim.d.prog), sim.d.holding]).toEqual(['playing', 0, false]);
      hold(sim);
      sim.until(() => num(sim.d.rabbit) > 0, 4);
      sim.input.release();
      sim.step(0.1);
      expect([num(sim.d.phase), sim.d.holding, sim.state]).toEqual([1, false, 'playing']);
    });
    it('lifting the finger outside the button still releases it (no stuck hold)', () => {
      const sim = new Sim(ID);
      toP2(sim);
      hold(sim);
      sim.step(0.3);
      sim.move(20, 80);
      sim.up(20, 80);
      sim.step(0.3);
      expect([sim.d.holding, num(sim.d.prog), sim.state]).toEqual([false, 0, 'playing']);
    });
  });

  // ==================================================================== P3 fake drum + fake victory
  describe('P3 · fake drum, fake trophy, the ring never lies', () => {
    it('LOSE + NEAR: a tap off the ring', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.until(() => num(sim.d.toClose) > 0.5 && num(sim.d.toClose) < 0.6, 3);
      box(sim);
      const o = lost(sim, 'magic.p3.offbeat');
      expect(isNear(o)).toBe(true);
    });
    it('one score per ring close: a double-tap on the beat counts once and never loses', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.until(() => num(sim.d.toClose) <= 0.19, 3); // early in the window
      box(sim);
      expect(num(sim.d.hits)).toBe(1);
      box(sim); // locked
      sim.step(T().LOCK + 0.01); // past the lock, still inside the same window
      expect(sim.d.inWindow).toBe(true);
      box(sim);
      expect([num(sim.d.hits), sim.state]).toEqual([1, 'playing']);
    });
    it('the fake trophy pops only once the last hit is left, high up, ≥ 90 px from the box', () => {
      const sim = new Sim(ID);
      toP3(sim);
      onBeat(sim);
      sim.step(0.5);
      expect(num(sim.d.popup)).toBe(0);
      onBeat(sim);
      sim.until(() => num(sim.d.popup) > 0, 1);
      expect(num(sim.d.hits)).toBe(2);
      expect(num(sim.d.boxTop) - num(sim.d.cupBottom)).toBeGreaterThanOrEqual(90);
      expect(num(sim.d.boxY)).toBeGreaterThan(H * 0.55);
    });
    it('LOSE + NEAR: claiming the fake trophy (a bait), excuse from the right groups', () => {
      const sim = new Sim(ID);
      toP3(sim);
      onBeat(sim);
      onBeat(sim);
      sim.until(() => num(sim.d.popup) >= 0.3, 1.5);
      sim.tap(num(sim.d.cupX), num(sim.d.cupY));
      const o = lost(sim, 'magic.p3.fakewin');
      expect(isNear(o)).toBe(true);
      expect(o.reason.closeness!).toBeGreaterThanOrEqual(0.9);
      expect(o.excuse.tag.startsWith('magic') || (isBankExcuse(o.excuse) && o.excuse.tags.some((t) => ['near_miss', 'multi_phase_boss', 'bait_trap'].includes(t)))).toBe(true);
    });
    it('REACT: a tap landing on the trophy the instant it appears is ignored', () => {
      const sim = new Sim(ID);
      toP3(sim);
      onBeat(sim);
      onBeat(sim);
      sim.until(() => num(sim.d.popup) > 0, 1);
      expect(num(sim.d.popup)).toBeLessThan(T().REACT);
      sim.tap(num(sim.d.cupX), num(sim.d.cupY));
      expect(sim.state).toBe('playing');
    });
    it('LOSE + NEAR: the P3 budget runs out at the box', () => {
      const sim = new Sim(ID);
      toP3(sim);
      sim.step(T().B3 + 0.2);
      expect(isNear(lost(sim, 'magic.p3.late'))).toBe(true);
    });
  });

  // ==================================================================== no leak, fast retry
  it('"Thử lại ngay" after a late loss: listeners gone after stop, phase 1 again with the exact first-attempt state', () => {
    const sim = new Sim(ID);
    const fresh = { ...sim.d };
    const listeners = sim.inputListeners;
    toP3(sim);
    onBeat(sim);
    onBeat(sim);
    sim.until(() => num(sim.d.popup) >= 0.3, 1.5);
    sim.tap(num(sim.d.cupX), num(sim.d.cupY));
    expect(settled(sim)?.kind).toBe('lose');
    sim.lm.stop();
    expect(sim.inputListeners).toBe(0);
    seedRandom(seed);
    sim.retry();
    expect(sim.state).toBe('playing');
    expect(sim.d).toEqual(fresh);
    expect(sim.inputListeners).toBe(listeners);
  });
});
