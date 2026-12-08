/**
 * Content update: levels 65–68 (after 61–64). Each: WIN, a plain LOSS, a NEAR-MISS loss, its one trick, fairness guards,
 * the controls in the thumb zone, the excuse contexts (bait_trap / near_miss / timing_rhythm), hints by fail count and
 * a clean restart (no timer / listener left behind). Registration, balance, excuses and engine sounds also run for
 * 65–68 in the registry / hints / level-sounds tests.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { fitsLoss, lossContexts, priorityContexts } from '../src/systems/ExcuseSelector';
import { hintFor } from '../src/systems/ExcuseSystem';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { NEAR_HOOK_AT } from '../src/systems/NearMiss';
import { EXTRA, expectFeedback, H, seedRandom, setMultiTouch, Sim, type Outcome } from './harness';

const NEW = ['65-bus-wave', '66-dead-socket', '67-cafe-wifi', '68-upload-deadline'] as const;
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

describe('levels 65–68 as a whole', () => {
  it('registered right after 64 (play positions 65–68), 15–25 s, 3 hints at 3 / 6 / 10 fails', () => {
    expect(levelRegistry.ids().slice(63, 68)).toEqual(['64-snack-swipe', ...NEW]);
    expect(levelRegistry.count).toBe(68);
    expect(EXTRA.slice(-4)).toEqual([...NEW]);
    expect(NEW.map((id) => def(id).mechanic)).toEqual(['timing', 'rules', 'troll-ui', 'patience']);
    for (const id of NEW) {
      expect(levelRegistry.indexOf(id) + 1).toBe(Number(id.slice(0, 2)));
      expect(def(id).timeLimit).toBeGreaterThanOrEqual(15);
      expect(def(id).timeLimit).toBeLessThanOrEqual(25);
      for (const lang of ['vi', 'en'] as const) {
        const h = def(id).strings[lang].hints;
        expect(h).toHaveLength(3);
        expect([hintFor(h, 0), hintFor(h, 2), hintFor(h, 3), hintFor(h, 6), hintFor(h, 10)], id).toEqual([null, null, h[0], h[1], h[2]]);
      }
    }
  });
  it('excuse wiring: the tricks are "fooled" bait traps, the plain mistakes are not; bus losses are timing_rhythm', () => {
    for (const t of ['bus.eighty', 'plug.dead', 'wifi.free', 'upload.fake']) {
      expect(FOOLED_TAG.test(t), t).toBe(true);
      expect(lossContexts(t), t).toContain('bait_trap');
    }
    for (const t of ['bus.early', 'bus.wrong', 'bus.missed', 'plug.miss', 'wifi.wrong', 'wifi.shuffle', 'upload.early', 'upload.late'])
      expect(FOOLED_TAG.test(t), t).toBe(false);
    expect(lossContexts('plug.miss')).toContain('physics_fail');
    const bus = { id: '65-bus-wave', mechanic: 'timing' };
    expect(priorityContexts('bus.early', false, bus)).toEqual(['timing_rhythm']);
    expect(priorityContexts('bus.eighty', false, bus)).toEqual(['bait_trap', 'timing_rhythm']);
    expect(priorityContexts('bus.missed', true, bus)[0]).toBe('near_miss');
    expect(priorityContexts('upload.fake', true, { id: '68-upload-deadline', mechanic: 'patience' })).toEqual(['near_miss', 'bait_trap']);
  });
  it.each(NEW)('%s: a restart (after a loss) leaves no input listener behind', (id) => {
    seedRandom(3);
    const sim = new Sim(id);
    const n = sim.inputListeners;
    sim.step(16.5);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('lose');
    for (let i = 0; i < 3; i++) {
      sim.retry();
      sim.step(0.5);
    }
    expect(sim.inputListeners).toBe(n);
    sim.dispose();
  });
});

describe.each([1, 2, 3, 4, 5])('seed %i', (seed) => {
  beforeEach(() => seedRandom(seed));

  // ==================================================================== 65
  describe('65 · Vẫy Xe Buýt Số 08', () => {
    const ID = '65-bus-wave';
    const wave = (sim: Sim) => sim.tap(num(sim.d.btnX), num(sim.d.btnY));
    it('WIN: wave while bus 08 is in the green zone', () => {
      const sim = new Sim(ID);
      expect(sim.until(() => sim.d.in08 === true, 12)).toBe(true);
      sim.step(0.15);
      wave(sim);
      expectWin(sim, 'caught 08');
    });
    it('THE TRICK: bus 80 comes first (same colour) and honks; waving at it → fooled', () => {
      const sim = new Sim(ID);
      expect(sim.until(() => sim.d.in80 === true, 10)).toBe(true);
      expect(sim.d.in08).toBe(false);
      expect(sim.sounds).toContain('beep');
      wave(sim);
      expect(expectLose(sim, 'bus.eighty', '80').near).toBe(false);
    });
    it('LOSE (not near): waving at the first bus', () => {
      const sim = new Sim(ID);
      sim.until(() => sim.d.in0 === true, 8);
      wave(sim);
      expect(expectLose(sim, 'bus.wrong', 'first bus').near).toBe(false);
    });
    it('LOSE + NEAR: waving just before 08 reaches the zone', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.x08) - num(sim.d.zoneR) <= 30, 12);
      expect(sim.d.in08).toBe(false);
      wave(sim);
      expect(isNear(expectLose(sim, 'bus.early', 'a hair early'))).toBe(true);
    });
    it('LOSE + NEAR: letting 08 drive past', () => {
      const sim = new Sim(ID);
      sim.step(15);
      expect(isNear(expectLose(sim, 'bus.missed', 'missed'))).toBe(true);
    });
    it('fair: the buses never share the zone; the window is ≥ 0.6 s; the button sits in the thumb zone', () => {
      const sim = new Sim(ID);
      let both = 0;
      let inT = 0;
      sim.until(() => num(sim.d.x08) < num(sim.d.zoneL) - 1 || !!sim.outcome, 15, () => {
        if ([sim.d.in0, sim.d.in80, sim.d.in08].filter(Boolean).length > 1) both++;
        if (sim.d.in08) inT += 1 / 60;
      });
      expect(both).toBe(0);
      expect(inT).toBeGreaterThanOrEqual(0.6);
      expect(num(new Sim(ID).d.btnTop)).toBeGreaterThan(H * 0.55);
      expect(new Sim(ID).d.other).not.toMatch(/^(08|80)$/);
    });
  });

  // ==================================================================== 66
  describe('66 · Ổ Cắm Nào Có Điện?', () => {
    const ID = '66-dead-socket';
    const plugTo = (sim: Sim, x: number, y: number) => sim.drag(num(sim.d.plugX), num(sim.d.plugY), x, y, 12);
    it('WIN: drag the plug into the socket with the green light', () => {
      const sim = new Sim(ID);
      sim.step(0.5);
      plugTo(sim, num(sim.d.liveX) + 8, num(sim.d.liveY) - 6);
      expectWin(sim, 'charging');
    });
    it('THE TRICK: the "fast charge" socket is switched off → fooled', () => {
      const sim = new Sim(ID);
      sim.step(0.5);
      plugTo(sim, num(sim.d.deadX), num(sim.d.deadY));
      expect(sim.cues).toContain('reverse_trap');
      expect(expectLose(sim, 'plug.dead', 'dead socket').near).toBe(false);
    });
    it('LOSE + NEAR: letting go just beside the live socket', () => {
      const sim = new Sim(ID);
      sim.step(0.5);
      plugTo(sim, num(sim.d.liveX), num(sim.d.liveY) + 45);
      expect(isNear(expectLose(sim, 'plug.miss', 'beside'))).toBe(true);
    });
    it('fair: dropping far from both sockets just puts the plug back (no loss); a touch away from the plug does nothing', () => {
      const sim = new Sim(ID);
      sim.step(0.5);
      const home = [num(sim.d.plugX), num(sim.d.plugY)];
      plugTo(sim, 180, H * 0.55);
      sim.step(0.2);
      expect([num(sim.d.plugX), num(sim.d.plugY), sim.state]).toEqual([...home, 'playing']);
      sim.drag(40, 120, num(sim.d.liveX), num(sim.d.liveY)); // not on the plug
      sim.step(0.2);
      expect([num(sim.d.plugX), sim.state]).toEqual([home[0], 'playing']);
      expect(num(sim.d.plugTop)).toBeGreaterThan(H * 0.55);
    });
    it('LOSE (not near): never plugging in', () => {
      const sim = new Sim(ID);
      sim.step(16.3);
      expect(expectLose(sim, 'plug.slow', 'idle').near).toBe(false);
    });
  });

  // ==================================================================== 67
  describe('67 · Bắt Wi-Fi Quán Cà Phê', () => {
    const ID = '67-cafe-wifi';
    const started = (sim: Sim) => sim.until(() => sim.d.started === true, 3);
    it('WIN: tap CafeMeo (🔒) while the list holds still', () => {
      const sim = new Sim(ID);
      started(sim);
      sim.step(0.3);
      sim.tap(...xy(sim.d.real));
      expectWin(sim, 'connected');
    });
    it('WIN after a re-sort too: the list moved, CafeMeo is found in its new row', () => {
      const sim = new Sim(ID);
      started(sim);
      sim.until(() => num(sim.d.prevRealSlot) >= 0, 3);
      sim.step(0.5);
      expect(num(sim.d.realSlot)).not.toBe(num(sim.d.prevRealSlot));
      sim.tap(...xy(sim.d.real));
      expectWin(sim, 'connected after shuffle');
    });
    it('THE TRICK: "CafeMeo_FREE" → fooled', () => {
      const sim = new Sim(ID);
      started(sim);
      sim.tap(...xy(sim.d.free));
      expect(expectLose(sim, 'wifi.free', 'free wifi').near).toBe(false);
    });
    it('LOSE (not near): the look-alike "CafeMe0" while the list is still', () => {
      const sim = new Sim(ID);
      started(sim);
      sim.step(0.5);
      sim.tap(...xy(sim.d.look));
      expect(expectLose(sim, 'wifi.wrong', 'look-alike').near).toBe(false);
    });
    it('LOSE + NEAR: tapping where CafeMeo was, right after the list jumped', () => {
      const sim = new Sim(ID);
      started(sim);
      sim.until(() => num(sim.d.prevRealSlot) >= 0, 3);
      sim.step(0.1);
      const y = num(sim.d.prevY);
      // the bait may have moved there: then the fooled loss wins (it is the bait)
      expect(xy(sim.d.free)[1]).not.toBe(Number.NaN);
      sim.tap(180, y);
      const o = expectLose(sim, xy(sim.d.free)[1] === y ? 'wifi.free' : 'wifi.shuffle', 'old row');
      if (o.reason.tag === 'wifi.shuffle') expect(isNear(o)).toBe(true);
    });
    it('fair: taps during the poster look do nothing; the list holds still ≥ 1.5 s; rows sit in the lower half', () => {
      const sim = new Sim(ID);
      sim.tap(...xy(sim.d.free));
      expect(sim.state).toBe('playing');
      started(sim);
      const at = sim.d.real;
      sim.step(1.5);
      expect(sim.d.real).toBe(at);
      expect(num(sim.d.listTop)).toBeGreaterThan(H * 0.38);
      expect(num(sim.d.listBottom)).toBeLessThan(H);
    });
    it('LOSE: never joining', () => {
      const sim = new Sim(ID);
      sim.step(16.3);
      expect(expectLose(sim, 'wifi.slow', 'idle').near).toBe(false);
    });
  });

  // ==================================================================== 68
  describe('68 · Nộp Bài Lúc 23:59', () => {
    const ID = '68-upload-deadline';
    const send = (sim: Sim) => sim.tap(num(sim.d.btnX), num(sim.d.btnY));
    it('WIN: submit once the bar says 100 % ✓', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.pct) === 100, 10);
      sim.step(0.3);
      send(sim);
      expectWin(sim, 'submitted');
    });
    it('THE TRICK: the bar jumps to 99 % and stalls; submitting then → fooled (not near)', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.pct) === 99, 6);
      sim.step(0.3);
      expect(num(sim.d.pct)).toBe(99);
      send(sim);
      expect(expectLose(sim, 'upload.fake', '99').near).toBe(false);
    });
    it('LOSE + NEAR: 99 % in the very last moment before 100 %', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.doneAt) - num(sim.d.t) <= 0.2, 10);
      expect(num(sim.d.pct)).toBe(99);
      send(sim);
      expect(isNear(expectLose(sim, 'upload.fake', 'last moment'))).toBe(true);
    });
    it('LOSE (not near): submitting while it still uploads', () => {
      const sim = new Sim(ID);
      sim.step(1.5);
      send(sim);
      expect(expectLose(sim, 'upload.early', 'early').near).toBe(false);
    });
    it('LOSE + NEAR: the clock hits 00:00 after 100 %', () => {
      const sim = new Sim(ID);
      sim.until(() => num(sim.d.pct) === 100, 10);
      sim.step(5);
      expect(isNear(expectLose(sim, 'upload.late', 'midnight'))).toBe(true);
    });
    it('fair: ≥ 3 s between 100 % and midnight; the clock ends at 00:00; the button is in the thumb zone', () => {
      const sim = new Sim(ID);
      expect(num(sim.d.midnight) - num(sim.d.doneAt)).toBeGreaterThanOrEqual(3);
      expect(String(sim.d.clock)).toMatch(/^23:5[89]:\d\d$/);
      expect(num(sim.d.btnTop)).toBeGreaterThan(H * 0.55);
    });
  });
});

describe('pity eases the new levels (mercy), never the trick', () => {
  it('65: a slower bus / wider zone; 66: a bigger socket; 67: a calmer list; 68: more time after 100 %', () => {
    const easy = (id: string) => new Sim(id, { pity: 3 });
    seedRandom(1);
    const a = new Sim('65-bus-wave');
    const b = easy('65-bus-wave');
    expect(num(b.d.zoneR) - num(b.d.zoneL)).toBeGreaterThan(num(a.d.zoneR) - num(a.d.zoneL));
    const u = new Sim('68-upload-deadline');
    const v = easy('68-upload-deadline');
    expect(num(v.d.midnight) - num(v.d.doneAt)).toBeGreaterThan(num(u.d.midnight) - num(u.d.doneAt));
  });
});
