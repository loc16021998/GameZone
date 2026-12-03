/**
 * SoundFXEngine (Web Audio synth), HapticEngine (navigator.vibrate) and Feedback (cue → sound + vibration):
 *   - safe without AudioContext / vibrate, or when the browser throws
 *   - mobile unlock on the first gesture, resume after iOS "interrupted", mute, voice cap, scene cut
 *   - every sound recipe is valid Web Audio (strict fake params), the engine never touches Math.random
 *   - the exact vibration patterns, priorities and switches
 *   - the cue table + the loss rule, then real levels: each trick fires its cue, wins / losses /
 *     near misses give the right feedback (the gameplay suites also check this on every outcome)
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CUE_MAP, CUES, Feedback, FAIL_DELAY, lossFeedback, trickCue } from '../src/core/Feedback';
import { canonical, HapticEngine, patternFor, patternMs, PATTERNS, PRIORITY, type HapticKind } from '../src/core/Haptics';
import { SFX, SoundFXEngine, UNLOCK_EVENTS } from '../src/core/SoundFX';
import { UI_VI } from '../src/i18n/ui';
import { EXCUSES } from '../src/data/excuses';
import { FOOLED_TAG } from '../src/systems/HallOfFame';
import { FakeAudioContext, fakeAudioCtor, FakeVibrate } from './fakeAudio';
import { expectFeedback, seedRandom, Sim } from './harness';

const num = (v: unknown) => Number(v);

const ready = () => {
  const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
  s.unlock();
  return { s, ctx: FakeAudioContext.instances.at(-1)! };
};

beforeEach(() => {
  FakeAudioContext.instances = [];
  FakeAudioContext.failNext = false;
});
afterEach(() => vi.useRealTimers());

// ====================================================================== SoundFXEngine
describe('SoundFXEngine: no Web Audio at all', () => {
  it('every call is a safe no-op', () => {
    const s = new SoundFXEngine({ AudioContext: null, doc: null });
    expect(s.available).toBe(false);
    expect(() => s.unlock()).not.toThrow();
    expect(s.ctxState).toBe('locked');
    for (const n of SFX) expect(s.play(n)).toBe(false);
    expect(() => s.newScene()).not.toThrow();
    expect(() => s.stopAll()).not.toThrow();
    s.muted = true;
    s.muted = false;
    expect(s.history).toEqual([]);
    expect(s.activeVoices).toBe(0);
  });
  it('the default constructor works where window has no AudioContext (happy-dom)', () => {
    expect(() => {
      const s = new SoundFXEngine();
      s.unlock();
      s.play('tap_ui');
    }).not.toThrow();
  });
  it('an AudioContext constructor that throws (blocked / too many contexts) is survived', () => {
    FakeAudioContext.failNext = true;
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    expect(() => s.unlock()).not.toThrow();
    expect(s.play('win_level')).toBe(false);
    s.unlock(); // the next gesture tries again
    expect(s.ctxState).toBe('running');
    expect(s.play('win_level')).toBe(true);
  });
});

describe('SoundFXEngine: mobile unlock (autoplay policy)', () => {
  it('nothing plays before the first gesture', () => {
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    expect(s.play('tap_ui')).toBe(false);
    expect(FakeAudioContext.instances).toHaveLength(0); // the context is only created inside a gesture
  });
  it('unlock() creates + resumes the context and starts a silent 1-sample buffer (iOS warm-up)', () => {
    const { s, ctx } = ready();
    expect(s.ctxState).toBe('running');
    expect(ctx.resumes).toBe(1);
    const warm = ctx.sources.find((x) => x.kind === 'buffer');
    expect(warm?.started).toBe(true);
    s.unlock(); // already running: no second context, no extra resume
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(ctx.resumes).toBe(1);
  });
  it.each(UNLOCK_EVENTS)('attachUnlock: a "%s" unlocks, then the listeners are removed', (ev) => {
    const target = new EventTarget();
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    const spy = vi.spyOn(s, 'unlock');
    s.attachUnlock(target);
    target.dispatchEvent(new Event(ev));
    expect(s.ctxState).toBe('running');
    for (const e of UNLOCK_EVENTS) target.dispatchEvent(new Event(e));
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('attachUnlock keeps listening while the context could not start yet', () => {
    const target = new EventTarget();
    FakeAudioContext.failNext = true;
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    const off = s.attachUnlock(target);
    target.dispatchEvent(new Event('touchstart'));
    expect(s.ctxState).toBe('locked');
    target.dispatchEvent(new Event('touchend'));
    expect(s.ctxState).toBe('running');
    off();
  });
  it("iOS 'interrupted' (a call, Siri): the sound is dropped, a resume is requested, the next one plays", () => {
    const { s, ctx } = ready();
    ctx.state = 'interrupted';
    expect(s.play('dodge_button')).toBe(false);
    expect(ctx.resumes).toBe(2);
    expect(s.play('dodge_button')).toBe(true);
  });
  it('the app going to the background suspends audio, coming back resumes it', () => {
    let hidden = false;
    const listeners: (() => void)[] = [];
    const doc = { get hidden() { return hidden; }, addEventListener: (_: string, fn: () => void) => listeners.push(fn) } as unknown as Document;
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc });
    s.unlock();
    const ctx = FakeAudioContext.instances[0];
    hidden = true;
    listeners.forEach((f) => f());
    expect(ctx.state).toBe('suspended');
    hidden = false;
    listeners.forEach((f) => f());
    expect(ctx.state).toBe('running');
  });
});

describe('SoundFXEngine: synthesis', () => {
  it.each([...SFX])('"%s" is valid Web Audio (strict params) and is recorded', (name) => {
    const { s, ctx } = ready();
    const before = ctx.sources.length;
    expect(s.play(name, { vol: 0.8, pitch: 1.2 })).toBe(true);
    expect(ctx.sources.length).toBeGreaterThan(before);
    expect(s.history.at(-1)).toBe(name);
    for (const src of ctx.sources) expect(src.started).toBe(true);
  });
  it('the 8 feedback sounds exist and are short (< 1 s of scheduled audio)', () => {
    for (const cue of CUES) {
      const { s, ctx } = ready();
      const n0 = ctx.sources.length;
      s.play(CUE_MAP[cue].sfx);
      const added = ctx.sources.slice(n0);
      expect(added.length, cue).toBeGreaterThan(0);
      expect(Math.max(...added.map((x) => x.at)), cue).toBeLessThan(1);
    }
  });
  it('tap_ui starts immediately (low latency: no scheduled delay)', () => {
    const { s, ctx } = ready();
    const n0 = ctx.sources.length;
    s.play('tap_ui');
    expect(ctx.sources.slice(n0).every((x) => x.at === 0)).toBe(true);
  });
  it('the delay option shifts every voice on the audio clock', () => {
    const { s, ctx } = ready();
    const n0 = ctx.sources.length;
    s.play('fail_excuse', { delay: FAIL_DELAY });
    expect(ctx.sources.slice(n0).every((x) => x.at >= FAIL_DELAY - 1e-9)).toBe(true);
  });
  it('muted: nothing is synthesized, the master gain goes to 0', () => {
    const { s, ctx } = ready();
    s.muted = true;
    const n0 = ctx.nodes.length;
    for (const n of ['tap_ui', 'reverse_trap', 'win_level'] as const) expect(s.play(n)).toBe(false);
    expect(ctx.nodes.length).toBe(n0);
    expect(s.history).toEqual([]);
    s.muted = false;
    expect(s.play('tap_ui')).toBe(true);
  });
  it('a muted player stays muted when audio unlocks later', () => {
    const s = new SoundFXEngine({ AudioContext: fakeAudioCtor, doc: null });
    s.muted = true;
    s.unlock();
    expect(s.play('win_level')).toBe(false);
  });
  it('voice cap: a flood of sounds is dropped instead of piling up; ended voices free their slot', () => {
    const { s, ctx } = ready();
    let played = 0;
    for (let i = 0; i < 100; i++) if (s.play('tap_ui')) played++;
    expect(s.activeVoices).toBeLessThanOrEqual(33);
    expect(played).toBeLessThan(100);
    expect(s.dropped).toBeGreaterThan(0);
    ctx.endAll();
    expect(s.activeVoices).toBe(0);
    expect(s.play('tap_ui')).toBe(true);
  });
  it('ended voices disconnect all their nodes (no lingering graph)', () => {
    const { s, ctx } = ready();
    const n0 = ctx.nodes.length;
    s.play('physics_wobble');
    ctx.endAll();
    const added = ctx.nodes.slice(n0);
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((n) => n.disconnected)).toBe(true);
  });
  it('newScene / stopAll on a fast restart: the old scene bus fades + disconnects, a fresh bus takes over', () => {
    vi.useFakeTimers();
    const { s, ctx } = ready();
    s.play('caught_sneak');
    const gains = () => ctx.nodes.filter((n) => n.kind === 'gain');
    const before = gains().length;
    s.stopAll();
    expect(gains().length).toBe(before + 1); // the new scene bus
    vi.advanceTimersByTime(100);
    expect(ctx.nodes.filter((n) => n.kind === 'gain' && n.disconnected).length).toBeGreaterThan(0);
    expect(s.play('caught_sneak')).toBe(true);
  });
  it('the audio engine never consumes gameplay randomness (Math.random)', () => {
    const spy = vi.spyOn(Math, 'random');
    const { s } = ready();
    for (const n of SFX) s.play(n);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

// ====================================================================== HapticEngine
describe('HapticEngine: safety', () => {
  it.each([
    ['no navigator', null],
    ['navigator without vibrate', {}],
    ['vibrate is not a function', { vibrate: true }],
  ])('%s → unsupported, every call is a no-op', (_n, nav) => {
    const h = new HapticEngine(nav as never, () => 0);
    expect(h.supported).toBe(false);
    expect(h.fire('trap_punish')).toBe(false);
    expect(() => h.cancel()).not.toThrow();
  });
  it('vibrate() throwing (not in a gesture / blocked) is swallowed', () => {
    const v = new FakeVibrate();
    v.mode = 'throw';
    const h = new HapticEngine(v, () => 0);
    expect(h.supported).toBe(true);
    expect(() => h.fire('win_celebrate')).not.toThrow();
    expect(h.fire('win_celebrate')).toBe(false);
    expect(() => h.cancel()).not.toThrow();
  });
  it('vibrate() refusing (returns false) is reported as not vibrated', () => {
    const v = new FakeVibrate();
    v.mode = 'refuse';
    expect(new HapticEngine(v, () => 0).fire('light_tap')).toBe(false);
  });
  it('the 📳 switch (enabled) and the 🔇 switch (silenced) both stop vibration', () => {
    const v = new FakeVibrate();
    const h = new HapticEngine(v, () => 0);
    h.enabled = false;
    expect(h.fire('trap_punish')).toBe(false);
    h.enabled = true;
    h.silenced = true;
    expect(h.fire('trap_punish')).toBe(false);
    expect(v.calls).toEqual([]);
    h.silenced = false;
    expect(h.fire('trap_punish')).toBe(true);
  });
  it('cancel() stops a running pattern (vibrate(0))', () => {
    const v = new FakeVibrate();
    const h = new HapticEngine(v, () => 0);
    h.fire('win_celebrate');
    h.cancel();
    expect(v.calls.at(-1)).toBe(0);
  });
});

describe('HapticEngine: patterns', () => {
  it.each([
    ['light_tap', [10]],
    ['trap_punish', [25, 30, 25]],
    ['near_miss_pulse', [20, 25, 40]],
    ['win_celebrate', [15, 30, 15, 30, 35]],
  ] as [HapticKind, number[]][])('%s = %j', (kind, p) => {
    expect(patternFor(kind)).toEqual(p);
    const v = new FakeVibrate();
    new HapticEngine(v, () => 0).fire(kind);
    expect(v.calls).toEqual([p]);
  });
  it('older names are aliases of the new patterns', () => {
    expect(canonical('tap')).toBe('light_tap');
    expect(canonical('troll')).toBe('trap_punish');
    expect(canonical('near')).toBe('near_miss_pulse');
    expect(canonical('win')).toBe('win_celebrate');
    for (const k of ['tap', 'troll', 'near', 'win'] as HapticKind[]) expect(patternFor(k)).toEqual(patternFor(canonical(k)));
  });
  it('every pattern is short and gentle (positive steps, ≤ 125 ms in total)', () => {
    for (const k of Object.keys(PATTERNS) as HapticKind[]) {
      expect(patternFor(k).every((x) => x > 0 && x <= 50), k).toBe(true);
      expect(patternMs(k), k).toBeLessThanOrEqual(125);
    }
  });
  it('a weaker buzz never cuts a stronger one still running; afterwards it plays', () => {
    let t = 0;
    const v = new FakeVibrate();
    const h = new HapticEngine(v, () => t);
    expect(h.fire('trap_punish')).toBe(true);
    t = 20;
    expect(h.fire('light_tap')).toBe(false);
    expect(h.fire('fail')).toBe(false);
    t = 20 + patternMs('trap_punish');
    expect(h.fire('light_tap')).toBe(true);
  });
  it('a stronger buzz replaces a weaker one; the same buzz twice on one frame vibrates once', () => {
    let t = 0;
    const v = new FakeVibrate();
    const h = new HapticEngine(v, () => t);
    h.fire('bump');
    t = 5;
    expect(h.fire('near_miss_pulse')).toBe(true);
    t = 10;
    expect(h.fire('near_miss_pulse')).toBe(false);
    expect(v.patterns).toEqual([[16], [20, 25, 40]]);
    expect(PRIORITY.win_celebrate).toBeGreaterThan(PRIORITY.light_tap);
  });
});

// ====================================================================== Feedback
describe('Feedback: cue table', () => {
  it('8 cues, each with a real sound and a vibration', () => {
    expect([...CUES]).toEqual(['tap_ui', 'reverse_trap', 'dodge_button', 'caught_sneak', 'physics_wobble', 'near_miss', 'fail_excuse', 'win_level']);
    for (const c of CUES) {
      expect(SFX).toContain(CUE_MAP[c].sfx);
      expect(PATTERNS[CUE_MAP[c].haptic]).toBeDefined();
    }
  });
  it.each([
    ['tap_ui', 'light_tap'],
    ['reverse_trap', 'trap_punish'],
    ['dodge_button', 'light_tap'],
    ['caught_sneak', 'trap_punish'],
    ['physics_wobble', 'bump'],
    ['near_miss', 'near_miss_pulse'],
    ['fail_excuse', 'fail'],
    ['win_level', 'win_celebrate'],
  ] as const)('%s → sound "%s"-cue + %s', (cue, haptic) => {
    const { s } = ready();
    const v = new FakeVibrate();
    const f = new Feedback(s, new HapticEngine(v, () => 0), () => 0);
    f.cue(cue);
    expect(s.history.at(-1)).toBe(cue);
    expect(v.patterns.at(-1)).toEqual(patternFor(haptic));
    expect(f.log).toEqual([cue]);
  });
  it('sound:false / haptic:false', () => {
    const { s } = ready();
    const v = new FakeVibrate();
    const f = new Feedback(s, new HapticEngine(v, () => 0), () => 0);
    f.cue('reverse_trap', { sound: false });
    expect(s.history).toEqual([]);
    expect(v.patterns).toHaveLength(1);
    f.cue('win_level', { haptic: false });
    expect(s.history).toEqual(['win_level']);
    expect(v.patterns).toHaveLength(1);
  });
  it('muted sound + vibration off: cues are still logged, nothing is heard or felt, nothing throws', () => {
    const { s } = ready();
    s.muted = true;
    const v = new FakeVibrate();
    const h = new HapticEngine(v, () => 0);
    h.enabled = false;
    const f = new Feedback(s, h, () => 0);
    for (const c of CUES) f.cue(c);
    expect(f.log).toHaveLength(8);
    expect(s.history).toEqual([]);
    expect(v.calls).toEqual([]);
  });
});

describe('Feedback: loss rule', () => {
  it.each([
    ['paradox.quit', false, 'reverse_trap', 'fail_excuse', 'trap_punish'],
    ['door.push', false, 'reverse_trap', 'fail_excuse', 'trap_punish'],
    ['gauntlet.p3.caught', false, 'caught_sneak', 'fail_excuse', 'trap_punish'],
    ['hand.called', false, 'caught_sneak', 'fail_excuse', 'trap_punish'],
    ['tea.spill', false, 'physics_wobble', 'fail_excuse', 'fail'],
    ['physics.cat', false, 'physics_wobble', 'fail_excuse', 'fail'],
    ['time.out', false, null, 'fail_excuse', 'fail'],
    ['sheep.miscount', false, null, 'fail_excuse', 'fail'],
    ['tea.spill', true, null, 'near_miss', 'near_miss_pulse'],
    ['paradox.quit', true, null, 'near_miss', 'near_miss_pulse'],
  ] as const)('%s (near=%s) → trick %s, then %s + %s', (tag, near, trick, cue, haptic) => {
    const p = lossFeedback(tag, near, FOOLED_TAG.test(tag));
    expect(p.trick).toBe(trick);
    expect(p.cue).toBe(cue);
    expect(p.haptic).toBe(haptic);
    expect(p.delay).toBe(trick ? FAIL_DELAY : 0);
  });
  it('every loss tag of the game gets a valid plan; fake-button losses always buzz trap_punish', () => {
    const tags = [...new Set([...Object.keys(UI_VI.dexWhenTags), ...EXCUSES.map((e) => e.tag)])].filter((t) => t !== 'any');
    for (const tag of tags) {
      const p = lossFeedback(tag, false, FOOLED_TAG.test(tag));
      expect(['fail_excuse']).toContain(p.cue);
      if (p.trick) expect(CUES).toContain(p.trick);
      if (FOOLED_TAG.test(tag)) expect(p.haptic, tag).toBe('trap_punish');
    }
    expect(trickCue('zzz.unknown')).toBeNull();
  });
  it('the engine does not repeat a trick cue the level just played; it does after 250 ms', () => {
    let t = 0;
    const { s } = ready();
    const f = new Feedback(s, new HapticEngine(new FakeVibrate(), () => t), () => t);
    f.cue('reverse_trap');
    t = 100;
    f.loss('door.push', false, false);
    expect(f.log).toEqual(['reverse_trap', 'fail_excuse']);
    t = 1000;
    f.loss('door.push', false, false);
    expect(f.log).toEqual(['reverse_trap', 'fail_excuse', 'reverse_trap', 'fail_excuse']);
  });
  it('trick sound first, then the fail jingle 0.28 s later (no overlap)', () => {
    const { s, ctx } = ready();
    const f = new Feedback(s, new HapticEngine(new FakeVibrate(), () => 0), () => 0);
    const n0 = ctx.sources.length;
    f.loss('tea.spill', false, false);
    expect(s.history.slice(-2)).toEqual(['physics_wobble', 'fail_excuse']);
    const added = ctx.sources.slice(n0);
    expect(Math.min(...added.map((x) => x.at))).toBe(0);
    expect(Math.max(...added.map((x) => x.at))).toBeGreaterThanOrEqual(FAIL_DELAY);
  });
});

// ====================================================================== real levels
describe('levels fire the cue of their trick (and keep their logic)', () => {
  beforeEach(() => seedRandom(1));

  it('19 · skip ad: the real × dodges (dodge_button ×2), the 3rd tap wins (win_level + win_celebrate)', () => {
    const sim = new Sim('19-skip-ad');
    for (let i = 0; i < 3; i++) {
      sim.tap(num(sim.d.realX), num(sim.d.realY));
      sim.step(0.35);
    }
    sim.settle(1.5);
    expect(sim.cues.filter((c) => c === 'dodge_button').length).toBeGreaterThanOrEqual(2);
    expect(sim.outcome?.kind).toBe('win');
    expectFeedback(sim);
    expect(sim.sounds).toContain('win_level');
  });

  it('18 · polite door: each push = reverse_trap; the 5th one loses with a trap buzz', () => {
    const sim = new Sim('18-polite-door');
    const { doorX: x, doorY: y } = sim.d;
    for (let i = 0; i < 5; i++) sim.drag(num(x), num(y), num(x), num(y) - 60, 4);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('lose');
    expect(sim.cues.filter((c) => c === 'reverse_trap').length).toBeGreaterThanOrEqual(5);
    expect(sim.cues.at(-1)).toBe('fail_excuse');
    expect(sim.haptics.last).toBe('trap_punish');
    expectFeedback(sim);
  });

  it('21 · bubble tea: no balancing → physics_wobble, then the fail jingle', () => {
    const sim = new Sim('21-bubble-tea');
    sim.step(15);
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('lose');
    expect(sim.cues).toContain('physics_wobble');
    expect(sim.sounds.slice(-2)).toEqual(['physics_wobble', 'fail_excuse']);
    expectFeedback(sim);
  });

  it('39 · paradox cup: the fake cup = reverse_trap; the fake "Retry" button = a trap loss', () => {
    const sim = new Sim('39-paradox-cup');
    for (let i = 0; i < 40 && !sim.d.fakeHit; i++) {
      sim.down(180, 400);
      sim.step(0.5);
      sim.up(180, 400);
      sim.step(0.12);
    }
    expect(sim.d.fakeHit).toBe(true);
    expect(sim.cues).toContain('reverse_trap');
    // wait for the trap button (last 4 s) and press it
    while (!sim.d.trap && sim.outcome === null) sim.step(0.1);
    sim.tap(num(sim.d.trapX), num(sim.d.trapY));
    sim.settle(1.2);
    expect(sim.outcome?.kind).toBe('lose');
    expect(sim.outcome?.kind === 'lose' && sim.outcome.reason.tag).toBe('paradox.quit');
    expectFeedback(sim);
  });

  it('a restart cuts the last attempt\'s sounds and vibration (fast retry)', () => {
    const sim = new Sim('21-bubble-tea');
    sim.step(15);
    sim.settle(1.2);
    const cancels = sim.vib.calls.filter((c) => c === 0).length;
    sim.retry();
    expect(sim.vib.calls.filter((c) => c === 0).length).toBe(cancels + 1);
    expect(sim.state).toBe('playing');
  });
});
