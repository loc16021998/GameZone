/**
 * Never two victory jingles at once.
 *   - the engine plays win_level on every win; 12 levels also played their own "clear" fanfare (the same C-E-G-C run)
 *     0–0.8 s before, and level 56 played "win": a smeared, doubled jingle. Now Feedback.win() stays silent (vibration
 *     only) when the level just played "clear", and no level plays the engine's own outcome sounds.
 *   - the only exceptions are tricks that FAKE an outcome on purpose.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { FANFARE_MS, Feedback } from '../src/core/Feedback';
import { HapticEngine } from '../src/core/Haptics';
import { SoundFXEngine } from '../src/core/SoundFX';
import { FakeAudioContext, fakeAudioCtor, FakeVibrate } from './fakeAudio';
import { expectFeedback, seedRandom, Sim } from './harness';

/** the engine's outcome sounds (a level may play "clear": the engine then yields) */
const ENGINE_SOUNDS = ['win', 'win_level', 'fail', 'fail_excuse', 'near_miss'];
const ALLOWED: Record<string, string[]> = {
  '12-dont-touch': ['fail'], // the fake "you lost" screen is the trick
  '52-magic-show': ['win'], // the fake victory popup (half volume) is the trick
};

beforeEach(() => {
  FakeAudioContext.instances = [];
  FakeAudioContext.failNext = false;
});

describe('levels never play the engine\'s outcome sounds', () => {
  const dirs = readdirSync('src/levels').filter((d) => /^\d{2}-/.test(d));
  it.each(dirs)('%s', (dir) => {
    const src = readFileSync(`src/levels/${dir}/index.ts`, 'utf8');
    const played = [...src.matchAll(/audio\.play\('([a-z_]+)'/g)].map((m) => m[1]);
    const bad = played.filter((s) => ENGINE_SOUNDS.includes(s) && !(ALLOWED[dir] ?? []).includes(s));
    expect(bad, `${dir} plays the engine's ${bad.join(', ')}`).toEqual([]);
  });
});

describe('Feedback.win(): one jingle, never two', () => {
  const setup = () => {
    let t = 1000;
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    s.unlock();
    s.setClock(() => t);
    const h = new HapticEngine(new FakeVibrate(), () => t);
    const f = new Feedback(s, h, () => t);
    return { s, h, f, at: (ms: number) => (t = ms) };
  };
  it('no level fanfare → win_level plays (+ the win vibration)', () => {
    const { s, h, f } = setup();
    f.win();
    expect(s.history.at(-1)).toBe('win_level');
    expect(h.last).toBe('win_celebrate');
  });
  it('the level just played "clear" (even 0.8 s before win()) → the engine stays silent, still vibrates', () => {
    const { s, h, f, at } = setup();
    s.play('clear');
    at(1800);
    f.win();
    expect(s.history).toEqual(['clear']);
    expect(f.log.at(-1)).toBe('win_level');
    expect(h.last).toBe('win_celebrate');
  });
  it('a "clear" long gone (> 1 s) or a muted / dropped one does not silence the win', () => {
    const { s, f, at } = setup();
    s.play('clear');
    at(1000 + FANFARE_MS + 1);
    f.win();
    expect(s.history.at(-1)).toBe('win_level');
    const b = setup();
    b.s.muted = true;
    b.s.play('clear'); // dropped: nothing was heard
    b.s.muted = false;
    b.f.win();
    expect(b.s.history.at(-1)).toBe('win_level');
  });
});

describe('real levels: exactly one victory jingle', () => {
  const num = (v: unknown) => Number(v);
  const jingles = (sim: Sim) => sim.sounds.filter((n) => n === 'win_level' || n === 'clear' || n === 'win');
  it('41 (plays its own "clear"): the engine stays silent → one jingle, the win still vibrates', () => {
    seedRandom(2);
    const sim = new Sim('41-alarm-swap');
    sim.until(() => num(sim.d.swaps) >= 1 && num(sim.d.sinceSwap) < 0.05, 4);
    sim.tap(num(sim.d.offX), num(sim.d.offY));
    sim.settle(1.5);
    expect(sim.outcome?.kind).toBe('win');
    expectFeedback(sim);
    expect(jingles(sim)).toEqual(['clear']);
  });
  it('56 (the crowd claps, no own jingle): the engine\'s win_level → one jingle', () => {
    seedRandom(2);
    const sim = new Sim('56-stoppage-shot');
    sim.down(num(sim.d.holdX), num(sim.d.holdY));
    sim.until(() => num(sim.d.power) >= 0.69, 2);
    sim.up(num(sim.d.holdX), num(sim.d.holdY));
    sim.settle(1.5);
    expect(sim.outcome?.kind).toBe('win');
    expectFeedback(sim);
    expect(jingles(sim)).toEqual(['win_level']);
    expect(sim.sounds).toContain('clap');
  });
});
