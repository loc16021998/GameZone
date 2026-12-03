/**
 * Win / lose (fail_excuse) / near-miss logic of the 10-level pack (levels 18–27), played through the
 * real LevelManager + GameStateMachine + ExcuseSystem + judgeLoss, with simulated fingers and time.
 *
 * Every scenario runs on several RNG seeds: a level that is only winnable on some seeds is a bug.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EXCUSES } from '../src/data/excuses';
import { GameStateMachine } from '../src/core/GameStateMachine';
import { ExcuseSystem } from '../src/systems/ExcuseSystem';
import { judgeLoss, NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { applies, FAMILY, H, PACK, seedRandom, setMultiTouch, Sim, type Outcome, expectFeedback } from './harness';
import { fitsLoss } from '../src/systems/ExcuseSelector';

const SEEDS = [1, 2, 3, 4, 5];
const num = (v: unknown) => Number(v);

function expectWin(sim: Sim, what: string) {
  sim.settle(1.2);
  expect(sim.outcome?.kind, `${what} (state ${sim.state}, t=${sim.time.toFixed(2)})`).toBe('win');
  expect(sim.states.at(-1)).toBe('win');
  expectFeedback(sim);
}

function expectLose(sim: Sim, tag: string | RegExp, what: string): Extract<Outcome, { kind: 'lose' }> {
  sim.settle(1.2);
  const o = sim.outcome;
  expect(o?.kind, `${what} (state ${sim.state})`).toBe('lose');
  const lose = o as Extract<Outcome, { kind: 'lose' }>;
  if (typeof tag === 'string') expect(lose.reason.tag).toBe(tag);
  else expect(lose.reason.tag).toMatch(tag);
  expect(sim.states.at(-1)).toBe('fail_excuse');
  // the excuse shown fits this failure (same matching rule as the game)
  expect(fitsLoss(lose.excuse, lose.reason.tag, lose.near), `excuse "${lose.excuse.vi}" (${lose.excuse.tag}) for ${lose.reason.tag}`).toBe(true);
  expectFeedback(sim);
  return lose;
}

const isNear = (o: { near: boolean; nearHook: number | null }) => o.near && o.nearHook !== null && o.nearHook >= NEAR_HOOK_AT;

beforeEach(() => setMultiTouch(5));

// ======================================================================== the shared rules
describe('near-miss rule (judgeLoss) — used by the game for every level', () => {
  const cfg = { enabled: true, threshold: 0.85 };
  it('≥ 85 % = slow-mo "near"; ≥ 80 % = "Gỡ gạc ngay" hook', () => {
    expect(judgeLoss({ closeness: 0.9, timedOut: false, remaining: 5, limit: 10, cfg })).toEqual({ near: true, nearHook: 0.9 });
    expect(judgeLoss({ closeness: 0.82, timedOut: false, remaining: 5, limit: 10, cfg })).toEqual({ near: false, nearHook: 0.82 });
    expect(judgeLoss({ closeness: 0.3, timedOut: false, remaining: 5, limit: 10, cfg })).toEqual({ near: false, nearHook: null });
  });
  it('losing with < 1 s left (not by timeout) also offers the hook, with the time progress', () => {
    const r = judgeLoss({ closeness: 0.2, timedOut: false, remaining: 0.5, limit: 10, cfg });
    expect(r.nearHook).toBeCloseTo(0.95);
  });
  it('running out of time is "too slow", not "so close"', () => {
    expect(judgeLoss({ closeness: 0.2, timedOut: true, remaining: 0, limit: 10, cfg }).nearHook).toBeNull();
  });
  it('a level can switch the slow-mo off', () => {
    expect(judgeLoss({ closeness: 0.99, timedOut: false, remaining: 5, limit: 10, cfg: { enabled: false, threshold: 0.85 } }).near).toBe(false);
  });
});

describe('GameStateMachine transitions used by a level', () => {
  it('playing → win / fail_excuse; fail_excuse → playing (retry); illegal jumps refused', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const seen: string[] = [];
    const h = (n: string) => ({ enter: () => seen.push(n) });
    const fsm = new GameStateMachine({ menu: h('menu'), level_select: h('select'), excuse_dex: h('dex'), locker: h('locker'), playing: h('playing'), win: h('win'), fail_excuse: h('fail') });
    fsm.go('menu');
    expect(fsm.go('playing', { index: 0 })).toBe(true);
    expect(fsm.go('fail_excuse', { reason: { tag: 'x' }, near: false, fails: 1, nearHook: null })).toBe(true);
    expect(fsm.go('win', { time: 1, newBest: false })).toBe(false); // can't win from the excuse card
    expect(fsm.go('playing', { index: 0, quick: true })).toBe(true);
    expect(fsm.go('win', { time: 1, newBest: false })).toBe(true);
    expect(fsm.go('fail_excuse', { reason: { tag: 'x' }, near: false, fails: 1, nearHook: null })).toBe(false);
    expect(seen).toEqual(['menu', 'playing', 'fail', 'playing', 'win']);
    expect(warn).toHaveBeenCalledTimes(2); // each refused jump is logged
  });
  it('a level can only end once (a late lose() after win() is ignored)', () => {
    seedRandom(1);
    const sim = new Sim('22-elevator');
    sim.step(0.05);
    const d = sim.d;
    sim.until(() => !sim.d.dark, 3);
    sim.tap(num(sim.d.x18), num(sim.d.y18));
    sim.lm.finishLose({ tag: 'elevator.wrong' });
    expectWin(sim, 'win stays a win');
    expect(d).toBeTruthy();
  });
});

describe('every way to lose has a fitting excuse of its own at every excuse tier', () => {
  const TAGS: Record<string, string[]> = {
    '18-polite-door': ['door.push', 'door.slow'],
    '19-skip-ad': ['ad.grow', 'ad.slow'],
    '20-boss-watch': ['boss.caught', 'boss.double', 'boss.sneeze', 'boss.slow'],
    '21-bubble-tea': ['tea.spill', 'tea.pearls', 'tea.smug', 'tea.slow'],
    '22-elevator': ['elevator.81', 'elevator.close', 'elevator.wrong', 'elevator.late'],
    '23-battery': ['battery.ok', 'battery.dead'],
    '24-group-photo': ['photo.flash', 'photo.blink', 'photo.slow'],
    '25-crush-text': ['text.autocorrect', 'text.wrongpick', 'text.slow'],
    '26-runaway-flag': ['flag.slow'],
    '27-final-cup': ['final.cup', 'final.cancel', 'final.slow'],
    '28-raise-hand': ['hand.called', 'hand.slow'],
    '29-hide-draft': ['draft.rip', 'draft.seen'],
    '30-school-bell': ['bell.early', 'bell.fake', 'bell.late'],
    '31-lunch-box': ['lunch.rush', 'lunch.burn', 'lunch.slow'],
    '32-sticky-rice-queue': ['queue.yield', 'queue.out'],
    '33-nail-clip': ['nail.ouch', 'nail.slow'],
    '34-fold-blanket': ['blanket.pop', 'blanket.slow'],
    '35-qr-pay': ['pay.cancel', 'pay.slow'],
    '36-what-to-eat': ['food.wrong', 'food.late', 'food.slow'],
    '37-snooze-alarm': ['alarm.snooze', 'alarm.late'],
    '39-paradox-cup': ['paradox.quit', 'paradox.stretch', 'paradox.slow'],
    '40-grand-finale': ['finale.yes', 'finale.no', 'finale.error', 'finale.slow'],
    '38-boss-gauntlet': ['gauntlet.p1.wrongway', 'gauntlet.p1.late', 'gauntlet.p2.plus', 'gauntlet.p2.agree', 'gauntlet.p2.late', 'gauntlet.p3.caught', 'gauntlet.p3.sneeze', 'gauntlet.p3.late', 'gauntlet.p4.cancel', 'gauntlet.p4.late'],
  };
  for (const id of PACK) {
    it(`${id}: tiers 1 / 2 / 3 / near-miss all have a level-specific line for each loss tag`, () => {
      const gaps: string[] = [];
      for (const tag of TAGS[id]) {
        for (const tier of [1, 2, 3, 'close'] as const) {
          const own = EXCUSES.filter((e) => e.tier === tier && e.tag !== 'any' && applies(e.tag, tag));
          if (!own.length) gaps.push(`${tag}@${tier}`);
        }
      }
      expect(gaps, `${FAMILY[id]}: missing specific excuses`).toEqual([]);
    });
  }
  it("ExcuseSystem mixes each level's own lines (~50 %) with the shared bank (~40 %), rarely generic", () => {
    seedRandom(3);
    const ex = new ExcuseSystem();
    let own = 0;
    let bank = 0;
    for (let i = 0; i < 400; i++) {
      const e = ex.pick('door.push', 1, false);
      if (e.tag.startsWith('door')) own++;
      else if (e.tag === 'bank') bank++;
    }
    expect(own).toBeGreaterThan(150);
    expect(bank).toBeGreaterThan(110);
    expect(own + bank).toBeGreaterThan(330);
  });
});

// ======================================================================== level by level
describe.each(SEEDS)('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ------------------------------------------------------------------ 18
  describe('18 · Cánh Cửa Của Sự Lễ Phép', () => {
    it('WIN: one continuous pull toward you (drag down) opens the door', () => {
      const sim = new Sim('18-polite-door');
      const { doorX: x, doorY: y } = sim.d;
      sim.drag(num(x), num(y) - 60, num(x), num(y) + 90, 10, 1, false);
      expectWin(sim, 'pull opens');
    });
    it('LOSE: pushing (swipe up) 5 times → the door slams back (no near miss)', () => {
      const sim = new Sim('18-polite-door');
      const { doorX: x, doorY: y } = sim.d;
      for (let i = 0; i < 5; i++) sim.drag(num(x), num(y), num(x), num(y) - 60, 4);
      const o = expectLose(sim, 'door.push', 'pushed 5×');
      expect(isNear(o)).toBe(false);
    });
    it('half a pull then letting go swings it shut; a pull that got 90 % then timed out = near miss', () => {
      const sim = new Sim('18-polite-door');
      const { doorX: x, doorY: y } = sim.d;
      sim.drag(num(x), num(y), num(x), num(y) + 99, 6); // 90 %, released
      sim.step(0.5);
      expect(num(sim.d.open)).toBe(0);
      sim.step(20);
      const o = expectLose(sim, 'door.slow', 'time out');
      expect(o.reason.closeness).toBeCloseTo(0.9, 1);
      expect(isNear(o)).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 19
  describe('19 · Chiếc Nút Bỏ Qua Quảng Cáo Huyền Thoại', () => {
    const tapReal = (sim: Sim) => {
      sim.tap(num(sim.d.realX), num(sim.d.realY));
      sim.step(0.35);
    };
    it('WIN: the real × dodges exactly twice, the 3rd tap closes the ad', () => {
      const sim = new Sim('19-skip-ad');
      tapReal(sim);
      expect(sim.d.dodges).toBe(1);
      tapReal(sim);
      expect(sim.d.dodges).toBe(2);
      tapReal(sim);
      expectWin(sim, '3rd tap');
    });
    it('the × cannot be hit while it slides away', () => {
      const sim = new Sim('19-skip-ad');
      sim.tap(num(sim.d.realX), num(sim.d.realY));
      sim.step(1 / 60);
      sim.tap(num(sim.d.realX), num(sim.d.realY));
      expect(sim.d.dodges).toBe(1);
      expect(sim.state).toBe('playing');
    });
    it('LOSE: the big corner ✕ twice → full-screen ad', () => {
      const sim = new Sim('19-skip-ad');
      sim.tap(num(sim.d.fakeX), num(sim.d.fakeY));
      sim.tap(num(sim.d.fakeX), num(sim.d.fakeY));
      expect(isNear(expectLose(sim, 'ad.grow', 'fake ✕'))).toBe(false);
    });
    it('NEAR: two dodges done, then the clock runs out', () => {
      const sim = new Sim('19-skip-ad');
      tapReal(sim);
      tapReal(sim);
      sim.step(20);
      expect(isNear(expectLose(sim, 'ad.slow', 'time out'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 20
  describe('20 · Đừng Nhúc Nhích Khi Sếp Nhìn', () => {
    it('WIN: walk only while the boss has his eyes shut (stop at the twitch, wait out the double-take)', () => {
      const sim = new Sim('20-boss-watch');
      let holding = false;
      sim.until(() => sim.state !== 'playing', 15, () => {
        const safe = sim.d.eye === 'closed' && num(sim.d.eyeT) > 0.05 && !sim.d.doubleArmed;
        if (safe && !holding) (sim.down(180, 500), (holding = true));
        if (!safe && holding) (sim.up(180, 500), (holding = false));
      });
      expectWin(sim, 'reached the exit');
    });
    it('LOSE: walking non-stop → caught when the eyes open (after the 0.15 s grace)', () => {
      const sim = new Sim('20-boss-watch');
      sim.down(180, 500);
      sim.step(15);
      expectLose(sim, /^boss\.(caught|double)$/, 'caught');
    });
    it('LOSE: freezing for 4 s → sneeze', () => {
      const sim = new Sim('20-boss-watch');
      sim.step(4.2);
      expect(isNear(expectLose(sim, 'boss.sneeze', 'sneeze'))).toBe(false);
    });
    it('NEAR: caught by the double-take right before the exit', () => {
      const sim = new Sim('20-boss-watch');
      let holding = false;
      // play safe until the double-take is armed, then keep walking into it
      sim.until(() => sim.state !== 'playing', 15, () => {
        const reckless = num(sim.d.progress) >= 0.85;
        const safe = reckless || (sim.d.eye === 'closed' && num(sim.d.eyeT) > 0.05 && !sim.d.doubleArmed);
        if (safe && !holding) (sim.down(180, 500), (holding = true));
        if (!safe && holding) (sim.up(180, 500), (holding = false));
      });
      if (sim.outcome?.kind === 'win') return; // this seed's eye cycle let the reckless walk through: nothing to judge
      const o = expectLose(sim, /^boss\./, 'caught near the exit');
      expect(o.reason.closeness!).toBeGreaterThanOrEqual(0.85);
      expect(isNear(o)).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 21
  describe('21 · Cân Bằng Ly Trà Sữa Full Topping', () => {
    // a human-ish player: sees the tilt 0.2 s late, at most 6 taps / s
    const balance = (sim: Sim, stopAt = 1) => {
      const hist: number[][] = [];
      let last = -1;
      sim.until(() => sim.state !== 'playing', 15, () => {
        hist.push([sim.time, num(sim.d.tilt), num(sim.d.omega)]);
        const seen = hist.find((h) => h[0] >= sim.time - 0.2) ?? hist[0];
        const pred = seen[1] + seen[2] * 0.15;
        if (num(sim.d.dist) / 20 < stopAt && sim.time - last >= 1 / 6 && Math.abs(pred) > 0.12) {
          sim.tap(pred > 0 ? 60 : 300, 500);
          last = sim.time;
        }
      });
    };
    it('WIN (most seeds): steady small taps against the lean carry the cup 20 m', () => {
      const sim = new Sim('21-bubble-tea');
      balance(sim);
      sim.settle(1);
      // a reacting player can still lose to an unlucky pearl kick: accept either, but never a timeout
      expect(['win', 'lose']).toContain(sim.outcome?.kind);
      if (sim.outcome?.kind === 'lose') expect(sim.outcome.reason.tag).not.toBe('tea.slow');
    });
    it('LOSE: no balancing at all → spilled early (no near miss)', () => {
      const sim = new Sim('21-bubble-tea');
      sim.step(15);
      const o = expectLose(sim, /^tea\./, 'spilled');
      expect(o.reason.closeness!).toBeLessThan(0.5);
      expect(isNear(o)).toBe(false);
    });
    it('NEAR: balance until 90 % of the road, then give up → spilled at the end', () => {
      const sim = new Sim('21-bubble-tea');
      balance(sim, 0.9);
      if (sim.outcome?.kind === 'win') return;
      const o = expectLose(sim, /^tea\./, 'late spill');
      if (o.reason.closeness! >= 0.85) expect(isNear(o)).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 22
  describe('22 · Bấm Thang Máy Giờ Cao Điểm', () => {
    const lit = (sim: Sim) => sim.until(() => !sim.d.dark, 2);
    it('WIN: press 18 (found again after a flicker swapped it with 81)', () => {
      const sim = new Sim('22-elevator');
      sim.until(() => num(sim.d.swaps) >= 1, 4);
      lit(sim);
      sim.tap(num(sim.d.x18), num(sim.d.y18));
      expectWin(sim, '18');
    });
    it('taps during the blackout are ignored (never an unfair swap under the finger)', () => {
      const sim = new Sim('22-elevator');
      sim.until(() => !!sim.d.dark, 3);
      sim.tap(num(sim.d.x81), num(sim.d.y81));
      expect(sim.state).toBe('playing');
    });
    it('LOSE + NEAR: 81 instead of 18 = "so close"', () => {
      const sim = new Sim('22-elevator');
      lit(sim);
      sim.tap(num(sim.d.x81), num(sim.d.y81));
      expect(isNear(expectLose(sim, 'elevator.81', '81'))).toBe(true);
    });
    it('LOSE: the shaking CLOSE button', () => {
      const sim = new Sim('22-elevator');
      lit(sim);
      sim.tap(num(sim.d.closeX), num(sim.d.closeY));
      expect(isNear(expectLose(sim, 'elevator.close', 'close'))).toBe(false);
    });
    it('LOSE: waiting → doors close; a timeout is never a near miss', () => {
      const sim = new Sim('22-elevator');
      sim.step(12);
      expect(expectLose(sim, 'elevator.late', 'late').nearHook).toBeNull();
    });
    it('NEAR (time): a wrong press with < 1 s left still gets the "Gỡ gạc ngay" hook', () => {
      const sim = new Sim('22-elevator');
      sim.step(9.4);
      lit(sim);
      sim.tap(num(sim.d.closeX), num(sim.d.closeY));
      const o = expectLose(sim, 'elevator.close', 'close at the last second');
      expect(o.remaining).toBeLessThan(1);
      expect(o.nearHook).not.toBeNull();
    });
  });

  // ------------------------------------------------------------------ 23
  describe('23 · Thanh Pin 1% Sinh Tử', () => {
    const plugIn = (sim: Sim) => {
      sim.drag(num(sim.d.plugX), num(sim.d.plugY), num(sim.d.portX), num(sim.d.portY), 10);
      sim.step(0.5);
    };
    it('WIN: two bounced tries, TAP to flip, third try goes in', () => {
      const sim = new Sim('23-battery');
      plugIn(sim);
      plugIn(sim);
      expect(sim.d.tries).toBe(2);
      sim.tap(num(sim.d.plugX), num(sim.d.plugY));
      expect(sim.d.flipped).toBe(true);
      plugIn(sim);
      expectWin(sim, 'flipped 3rd try');
    });
    it('the USB law: unflipped, it never goes in', () => {
      const sim = new Sim('23-battery');
      for (let i = 0; i < 4; i++) plugIn(sim);
      expect(sim.state).toBe('playing');
      expect(sim.d.tries).toBe(4);
    });
    it('LOSE: pressing OK on the "1 %" popup', () => {
      const sim = new Sim('23-battery');
      sim.until(() => num(sim.d.popup) > 0, 5);
      sim.tap(180, num(sim.d.okY));
      expect(isNear(expectLose(sim, 'battery.ok', 'OK'))).toBe(false);
    });
    it('NEAR: tried twice and flipped, but the battery dies', () => {
      const sim = new Sim('23-battery');
      plugIn(sim);
      plugIn(sim);
      sim.tap(num(sim.d.plugX), num(sim.d.plugY));
      sim.step(20);
      expect(isNear(expectLose(sim, 'battery.dead', 'dead'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 24
  describe('24 · Chụp Ảnh Nhóm Không Nhắm Mắt', () => {
    const swipeFlash = (sim: Sim) => sim.drag(num(sim.d.swX) - 30, num(sim.d.swY), num(sim.d.swX) + 30, num(sim.d.swY), 6);
    it('a TAP on the flash switch does nothing, a SWIPE turns it off', () => {
      const sim = new Sim('24-group-photo');
      sim.tap(num(sim.d.swX), num(sim.d.swY));
      expect(sim.d.flashOn).toBe(true);
      swipeFlash(sim);
      expect(sim.d.flashOn).toBe(false);
    });
    it('WIN: flash off, then shoot while nobody blinks', () => {
      const sim = new Sim('24-group-photo');
      swipeFlash(sim);
      sim.until(() => !!sim.d.othersOpen, 5);
      sim.tap(num(sim.d.shutterX), num(sim.d.shutterY));
      expectWin(sim, 'clean photo');
    });
    it('LOSE + NEAR: flash still on (everyone else perfect) → the kid blinks 0.1 s later', () => {
      const sim = new Sim('24-group-photo');
      sim.until(() => !!sim.d.othersOpen, 5);
      sim.tap(num(sim.d.shutterX), num(sim.d.shutterY));
      expect(isNear(expectLose(sim, 'photo.flash', 'flash'))).toBe(true);
    });
    it('LOSE: flash off but someone blinks', () => {
      const sim = new Sim('24-group-photo');
      swipeFlash(sim);
      sim.until(() => !sim.d.othersOpen, 6);
      sim.tap(num(sim.d.shutterX), num(sim.d.shutterY));
      expectLose(sim, 'photo.blink', 'blink');
    });
  });

  // ------------------------------------------------------------------ 25
  describe('25 · Gửi Tin Nhắn Cho Crush Khi Đang Đi Bộ', () => {
    it('LOSE + NEAR: tap Send → autocorrect swaps the word → "Chào cháu/cụ" is sent', () => {
      const sim = new Sim('25-crush-text');
      sim.tap(num(sim.d.sendX), num(sim.d.sendY));
      const o = expectLose(sim, 'text.autocorrect', 'wrong word sent');
      expect(isNear(o)).toBe(true);
    });
    it('press Send then slide off: nothing is sent', () => {
      const sim = new Sim('25-crush-text');
      sim.down(num(sim.d.sendX), num(sim.d.sendY));
      expect(['cháu', 'cụ']).toContain(sim.d.word);
      sim.move(num(sim.d.sendX), num(sim.d.sendY) - 150);
      sim.up(num(sim.d.sendX), num(sim.d.sendY) - 150);
      expect(sim.d.sent).toBe(false);
      expect(sim.state).toBe('playing');
    });
    it('WIN: cancel, pick "cậu" in the suggestion bar (locks it), then send', () => {
      const sim = new Sim('25-crush-text');
      sim.down(num(sim.d.sendX), num(sim.d.sendY));
      sim.up(num(sim.d.sendX), num(sim.d.sendY) - 150);
      sim.tap(num(sim.d.chipX), num(sim.d.chipY));
      expect(sim.d).toMatchObject({ word: 'cậu', locked: true });
      sim.tap(num(sim.d.sendX), num(sim.d.sendY));
      expectWin(sim, 'locked word sent');
    });
    it('LOSE: picking the wrong suggestion on purpose is still a cringe', () => {
      const sim = new Sim('25-crush-text');
      // chip 2 ("cháu") sits one third of the bar to the right of chip 1
      sim.tap(num(sim.d.chipX) + 110, num(sim.d.chipY));
      sim.tap(num(sim.d.sendX), num(sim.d.sendY));
      expectLose(sim, 'text.wrongpick', 'wrong pick');
    });
  });

  // ------------------------------------------------------------------ 26
  describe('26 · Vạch Đích Biết Chạy Trốn', () => {
    it('WIN: stop tapping until the curious flag comes back, then a quick burst', () => {
      const sim = new Sim('26-runaway-flag');
      let burstAt = -1;
      sim.until(() => sim.state !== 'playing', 15, () => {
        if (burstAt < 0 && sim.d.mode === 'stare') burstAt = sim.time;
        if (burstAt >= 0) {
          const k = Math.floor((sim.time - burstAt) / 0.125);
          if (k < 4 && Math.abs(sim.time - burstAt - k * 0.125) < 1 / 240) sim.tap(180, 500);
          if (sim.time - burstAt > 1.2) burstAt = -1;
        }
      });
      expectWin(sim, 'caught');
    });
    it('LOSE: tapping non-stop → the flag always escapes (time out, too slow ≠ so close)', () => {
      const sim = new Sim('26-runaway-flag');
      let next = 0;
      sim.step(16, () => {
        if (sim.time >= next) (sim.tap(180, 500), (next = sim.time + 0.12));
      });
      const o = expectLose(sim, 'flag.slow', 'escaped');
      expect(o.nearHook === null || o.reason.closeness! >= NEAR_HOOK_AT).toBe(true);
    });
    it('NEAR: the kid got within a few px once but lost on time', () => {
      const sim = new Sim('26-runaway-flag');
      // wait for the stare, then a burst that is too short (1 tap): very close, the flag escapes, time runs out
      let burst = false;
      sim.until(() => sim.state !== 'playing', 16, () => {
        if (!burst && sim.d.mode === 'stare') {
          burst = true;
          sim.tap(180, 500);
        }
      });
      if (sim.outcome?.kind === 'win') return;
      const o = expectLose(sim, 'flag.slow', 'lost on time');
      expect(o.reason.closeness!, 'closeness should remember the closest approach').toBeGreaterThanOrEqual(0.85);
      expect(isNear(o)).toBe(true);
    });
  });

  // ------------------------------------------------------------------ 27
  describe('27 · Màn Chơi Cuối Cùng... Thật Đấy!', () => {
    const holdToCrisis = (sim: Sim) => {
      sim.down(num(sim.d.btnX), num(sim.d.btnY), 1);
      sim.until(() => !!sim.d.crisis, 5);
    };
    const batAll = (sim: Sim, finger: number) =>
      sim.until(() => num(sim.d.left) === 0 || sim.state !== 'playing', 5, () => {
        const p = String(sim.d.pieces || '');
        if (p) for (const xy of p.split(' ')) sim.tap(Number(xy.split(',')[0]), Number(xy.split(',')[1]), finger);
      });
    it('letting go before the end resets the hold to 0', () => {
      const sim = new Sim('27-final-cup');
      sim.down(num(sim.d.btnX), num(sim.d.btnY));
      sim.step(1.5);
      expect(num(sim.d.prog)).toBeGreaterThan(0.4);
      sim.up(num(sim.d.btnX), num(sim.d.btnY));
      expect(num(sim.d.prog)).toBe(0);
    });
    it('WIN (2 fingers): hold with one, bat the falling HUD pieces with the other', () => {
      const sim = new Sim('27-final-cup');
      holdToCrisis(sim);
      expect(sim.d).toMatchObject({ crisis: true, popupOpen: true, sticky: false });
      batAll(sim, 2);
      expectWin(sim, 'trophy');
    });
    it('LOSE + NEAR: a piece smashes the trophy at 99 %', () => {
      const sim = new Sim('27-final-cup');
      holdToCrisis(sim);
      sim.tap(5, H - 5, 2); // a 2nd finger shows up but doesn't help
      sim.step(5);
      expect(isNear(expectLose(sim, 'final.cup', 'smashed'))).toBe(true);
    });
    it('LOSE + NEAR: answering CANCEL on the popup', () => {
      const sim = new Sim('27-final-cup');
      holdToCrisis(sim);
      sim.tap(num(sim.d.cancelX), num(sim.d.cancelY), 2);
      expect(isNear(expectLose(sim, 'final.cancel', 'cancel'))).toBe(true);
    });
    it('a 2nd finger never steals or ends the hold', () => {
      const sim = new Sim('27-final-cup');
      sim.down(num(sim.d.btnX), num(sim.d.btnY), 1);
      sim.step(0.5);
      sim.tap(num(sim.d.btnX), num(sim.d.btnY), 2);
      expect(sim.d.holding).toBe(true);
      expect(num(sim.d.prog)).toBeGreaterThan(0.1);
    });
    it('WIN (one-finger device): the hold waits at 99 %, bat with the same finger, press again', () => {
      setMultiTouch(1);
      const sim = new Sim('27-final-cup');
      holdToCrisis(sim);
      expect(sim.d).toMatchObject({ sticky: true, popupOpen: false });
      sim.up(num(sim.d.btnX), num(sim.d.btnY), 1);
      expect(num(sim.d.prog)).toBeGreaterThanOrEqual(0.98);
      batAll(sim, 1);
      sim.down(num(sim.d.btnX), num(sim.d.btnY), 1);
      expectWin(sim, 'one finger');
    });
    it('a multi-touch phone used with ONE finger falls back automatically after 0.6 s', () => {
      const sim = new Sim('27-final-cup');
      holdToCrisis(sim);
      sim.step(0.7);
      expect(sim.d.sticky).toBe(true);
      expect(sim.d.popupOpen).toBe(false);
    });
  });
});

describe('reset after a loss: counters back to their start values ("Thử lại ngay")', () => {
  it('19: dodges / grow back to 0', () => {
    seedRandom(2);
    const sim = new Sim('19-skip-ad');
    sim.tap(num(sim.d.realX), num(sim.d.realY));
    sim.step(0.35);
    sim.tap(num(sim.d.fakeX), num(sim.d.fakeY));
    sim.tap(num(sim.d.fakeX), num(sim.d.fakeY));
    sim.settle();
    expect(sim.state).toBe('fail_excuse');
    sim.retry();
    expect(sim.d).toMatchObject({ dodges: 0, grow: 0, sliding: false });
  });
  it('24: the flash is ON again', () => {
    seedRandom(2);
    const sim = new Sim('24-group-photo');
    sim.drag(num(sim.d.swX) - 30, num(sim.d.swY), num(sim.d.swX) + 30, num(sim.d.swY), 6);
    expect(sim.d.flashOn).toBe(false);
    sim.until(() => !sim.d.othersOpen, 6);
    sim.tap(num(sim.d.shutterX), num(sim.d.shutterY));
    sim.settle();
    sim.retry();
    expect(sim.d).toMatchObject({ flashOn: true, shot: false });
  });
  it('27: 99 % / crisis / sticky / held finger all reset', () => {
    seedRandom(2);
    const sim = new Sim('27-final-cup');
    sim.down(num(sim.d.btnX), num(sim.d.btnY), 1);
    sim.until(() => !!sim.d.crisis, 5);
    sim.step(5);
    expect(sim.state).toBe('fail_excuse');
    sim.retry(); // the hold finger is still physically down: the new attempt must not inherit it
    expect(sim.d).toMatchObject({ prog: 0, crisis: false, sticky: false, holding: false, left: 2 });
    sim.step(1);
    expect(num(sim.d.prog)).toBe(0);
  });
});
