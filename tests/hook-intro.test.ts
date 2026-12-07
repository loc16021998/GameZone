/**
 * The first 10 seconds: "Màn Chào Sân: Chiếc Nút Dễ Nhất Quả Đất" (levels/special/hook.ts) + the boot route.
 *   - a new player opens straight into the warm-up; onboarded players get the menu; links / dev params win
 *   - "onboarded" persists in localStorage
 *   - the real button dodges exactly 2 times (shrinking, fixed spots), then stays and blinks → touch = win
 *   - the golden decoy = a trap loss (hook.bait), running out of time = hook.late; fitting excuses,
 *     the right sound / vibration; time out at the blinking button = "Gỡ gạc ngay" (≥ 80 %)
 *   - Retry resets everything (dodges, position, size, decoy); the whole loss loop fits in 10 s
 *   - the warm-up never enters the level list: level 1 is still level 1
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bootRoute } from '../src/core/BootRoute';
import { Progress } from '../src/core/Progress';
import { EXCUSES } from '../src/data/excuses';
import { levelRegistry } from '../src/levels/LevelRegistry';
import hookLevel, { HOOK_ID, hookSpots } from '../src/levels/special/hook';
import { fitsLoss } from '../src/systems/ExcuseSelector';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { expectFeedback, seedRandom, Sim, type Outcome } from './harness';

const num = (v: unknown) => Number(v);
type Lose = Extract<Outcome, { kind: 'lose' }>;
const SEEDS = [1, 2, 3, 4, 5];

const tapBtn = (sim: Sim) => sim.tap(num(sim.d.btnX), num(sim.d.btnY));
/** tap the real button once it has arrived (a dodge slide takes 0.2 s) */
const tapWhenThere = (sim: Sim) => {
  while (sim.d.sliding) sim.step(0.05);
  tapBtn(sim);
};

// ====================================================================== boot
describe('boot route', () => {
  const R = (q: string, onboarded: boolean) => bootRoute(new URLSearchParams(q), { onboarded, levelCount: levelRegistry.count });
  it('a brand-new player opens straight into the warm-up (no menu, no tutorial)', () => {
    expect(R('', false)).toEqual({ kind: 'hook' });
  });
  it('an onboarded player gets the menu', () => {
    expect(R('', true)).toEqual({ kind: 'menu' });
  });
  it('a friend\'s challenge link wins over the warm-up; dev params win over everything', () => {
    expect(R('c=BT-6-12-5-K3', false)).toEqual({ kind: 'challenge', code: 'BT-6-12-5-K3' });
    expect(R('level=3', false)).toEqual({ kind: 'level', index: 2 });
    expect(R('daily', false)).toEqual({ kind: 'daily' });
    expect(R('hook', true)).toEqual({ kind: 'hook' });
  });
  it('a bad ?level is ignored', () => {
    for (const q of ['level=0', 'level=999', 'level=abc', 'level=2.5']) expect(R(q, false)).toEqual({ kind: 'hook' });
  });
});

describe('onboarded flag (localStorage)', () => {
  beforeEach(() => localStorage.clear());
  it('new install → not onboarded → warm-up; after the warm-up (won / skipped) → menu, also after a reload', () => {
    const p = new Progress();
    expect(p.data.onboarded).toBe(false);
    p.setOnboarded();
    const reloaded = new Progress();
    expect(reloaded.data.onboarded).toBe(true);
    expect(bootRoute(new URLSearchParams(''), { onboarded: reloaded.data.onboarded, levelCount: 40 })).toEqual({ kind: 'menu' });
  });
  it('an older save with progress counts as onboarded (no warm-up for veterans)', () => {
    localStorage.setItem('binh-tinh-nao/progress/v2', JSON.stringify({ version: 2, lang: 'vi', fails: { '01-shy-button': 2 }, best: {}, unlocked: 1 }));
    expect(new Progress().data.onboarded).toBe(true);
  });
});

// ====================================================================== the level
describe('warm-up definition', () => {
  it('8 s, not in the level list: level 1 is still level 1 and the order is untouched', () => {
    expect(hookLevel.timeLimit).toBe(8);
    expect(levelRegistry.ids()).not.toContain(HOOK_ID);
    expect(levelRegistry.ids()[0]).toBe('01-shy-button');
    expect(levelRegistry.ids()).toHaveLength(60);
  });
  it.each([600, 640, 700, 740, 800])('H=%i: every button spot is on screen, below the HUD, clear of the decoy', (H) => {
    const W = 360;
    const T = hookLevel.tune!;
    const spots = hookSpots(W, H);
    spots.forEach((p, i) => {
      const k = T.SHRINK ** i;
      const w = T.W * k;
      const h = T.H * k;
      expect(p.x - w / 2, `spot ${i}`).toBeGreaterThanOrEqual(8);
      expect(p.x + w / 2, `spot ${i}`).toBeLessThanOrEqual(W - 8);
      expect(p.y - h / 2, `spot ${i}`).toBeGreaterThan(100); // HUD + skip pill
    });
    // after the 2nd dodge the real button and the decoy (at spot 0) must not overlap: no unfair taps
    const fin = spots[2];
    const k = T.SHRINK ** 2;
    expect(Math.abs(fin.y - spots[0].y)).toBeGreaterThan((T.H * k) / 2 + 66 / 2);
  });
  it('excuses exist for both ways to lose, at every tier, and fit their loss', () => {
    for (const tag of ['hook.bait', 'hook.late']) {
      for (const tier of [1, 2, 3, 'close'] as const) {
        expect(EXCUSES.some((e) => e.tier === tier && e.tag !== 'any' && (tag === e.tag || tag.startsWith(e.tag + '.'))), `${tag}@${tier}`).toBe(true);
      }
    }
    expect(FOOLED_TAG.test('hook.bait')).toBe(true); // the decoy counts as "fooled" (Hall of Shame, trap buzz)
    expect(FOOLED_TAG.test('hook.late')).toBe(false);
  });
});

describe.each(SEEDS)('warm-up gameplay (seed %i)', (seed) => {
  beforeEach(() => seedRandom(seed));

  it('starts as the bait: one big button in the thumb zone, no decoy, no dodge yet', () => {
    const sim = new Sim(HOOK_ID);
    const [s0] = hookSpots(360, 740);
    expect(sim.d).toMatchObject({ phase: 'bait', dodges: 0, decoy: false, shrink: 1, btnX: s0.x, btnY: s0.y });
  });

  it('WIN: dodges exactly twice (shrinking, decoy appears), then stays and blinks; the 3rd touch wins', () => {
    const sim = new Sim(HOOK_ID);
    const spots = hookSpots(360, 740);
    tapBtn(sim);
    expect(sim.d).toMatchObject({ dodges: 1, phase: 'dodging', decoy: true });
    expect(sim.cues).toContain('dodge_button');
    tapWhenThere(sim);
    expect(sim.d).toMatchObject({ dodges: 2, phase: 'ready' });
    while (sim.d.sliding) sim.step(0.05);
    expect(sim.d).toMatchObject({ btnX: spots[2].x, btnY: spots[2].y });
    expect(num(sim.d.shrink)).toBeLessThan(1);
    expect(sim.cues.filter((c) => c === 'dodge_button')).toHaveLength(2);
    sim.step(0.4); // it really stays put
    expect(sim.d).toMatchObject({ btnX: spots[2].x, btnY: spots[2].y, dodges: 2 });
    tapBtn(sim);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('win');
    expectFeedback(sim);
    expect(sim.time).toBeLessThan(5.5);
  });

  it('taps on the button while it is still sliding do not count (no double dodge, no decoy loss)', () => {
    const sim = new Sim(HOOK_ID);
    tapBtn(sim);
    for (let i = 0; i < 3; i++) {
      sim.step(1 / 60);
      expect(sim.d.sliding).toBe(true);
      tapBtn(sim); // the button is mid-air (still over the decoy spot): ignored
    }
    expect(sim.d.dodges).toBe(1);
    expect(sim.state).toBe('playing');
  });

  it('never more than 2 dodges, however you tap', () => {
    const sim = new Sim(HOOK_ID);
    for (let i = 0; i < 2; i++) tapWhenThere(sim);
    expect(sim.d.dodges).toBe(2);
    while (sim.d.sliding) sim.step(0.05);
    tapBtn(sim);
    expect(sim.state).not.toBe('playing');
    expect(num(sim.d.dodges)).toBe(2);
  });

  it('touching empty space does nothing', () => {
    const sim = new Sim(HOOK_ID);
    sim.tap(30, 700);
    sim.tap(330, 130);
    sim.step(0.3);
    expect(sim.d).toMatchObject({ dodges: 0, phase: 'bait' });
    expect(sim.state).toBe('playing');
  });

  it('LOSE: greedy for the golden "NHẬN THƯỞNG GẤP ĐÔI" → trap loss, a fitting excuse, trap buzz', () => {
    const sim = new Sim(HOOK_ID);
    tapBtn(sim);
    sim.step(0.3);
    sim.tap(num(sim.d.decoyX), num(sim.d.decoyY));
    sim.settle(1.2);
    const o = sim.outcome as Lose;
    expect(o.kind).toBe('lose');
    expect(o.reason.tag).toBe('hook.bait');
    expect(o.near).toBe(false);
    expect(fitsLoss(o.excuse, o.reason.tag, o.near)).toBe(true);
    expect(sim.cues).toContain('reverse_trap');
    expect(sim.haptics.last).toBe('trap_punish');
    expectFeedback(sim);
    expect(sim.time).toBeLessThan(5.5);
  });

  it('LOSE: no touch at all → time out (hook.late) at 8 s, not a near miss', () => {
    const sim = new Sim(HOOK_ID);
    sim.step(8.2);
    sim.settle(1.2);
    const o = sim.outcome as Lose;
    expect(o.reason.tag).toBe('hook.late');
    expect(o.near).toBe(false);
    expect(o.nearHook).toBeNull();
    expect(fitsLoss(o.excuse, o.reason.tag, o.near)).toBe(true);
    expectFeedback(sim);
  });

  it('NEAR: timing out while the real button blinks → "Gỡ gạc ngay" hook (≥ 80 %) without slow-mo', () => {
    const sim = new Sim(HOOK_ID);
    tapWhenThere(sim);
    tapWhenThere(sim);
    sim.step(8);
    sim.settle(1.2);
    const o = sim.outcome as Lose;
    expect(o.reason.tag).toBe('hook.late');
    expect(o.nearHook).not.toBeNull();
    expect(o.nearHook!).toBeGreaterThanOrEqual(NEAR_HOOK_AT);
    expectFeedback(sim);
  });

  it('RETRY resets 100 %: dodges, position, size and decoy; then the same rules apply again', () => {
    const sim = new Sim(HOOK_ID);
    tapWhenThere(sim);
    tapWhenThere(sim);
    while (sim.d.sliding) sim.step(0.05);
    sim.tap(num(sim.d.decoyX), num(sim.d.decoyY)); // greedy at the very end
    sim.settle(1.2);
    expect(sim.state).toBe('fail_excuse');
    sim.retry();
    const [s0] = hookSpots(360, 740);
    expect(sim.state).toBe('playing');
    expect(sim.time).toBe(0);
    expect(sim.d).toMatchObject({ phase: 'bait', dodges: 0, decoy: false, shrink: 1, sliding: false, btnX: s0.x, btnY: s0.y });
    tapWhenThere(sim);
    tapWhenThere(sim);
    while (sim.d.sliding) sim.step(0.05);
    tapBtn(sim);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('win');
  });

  it('a returning failer (failCount > 0) plays by exactly the same rules', () => {
    const sim = new Sim(HOOK_ID, { fails: 3 });
    tapWhenThere(sim);
    tapWhenThere(sim);
    while (sim.d.sliding) sim.step(0.05);
    tapBtn(sim);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('win');
  });
});
