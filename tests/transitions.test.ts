/**
 * Scene transitions ("nhanh nhưng có nhịp cảm xúc"):
 *   - each kind sets the right phase for the right time, then always comes back to `idle`
 *   - spamming retry / scene changes / cancel never leaves a half-finished transition or a stray timer
 *   - reduced motion: shorter, opacity-only, no near-miss flash
 *   - sound / haptics are optional; a broken view never blocks
 *   - the view animates transform / opacity only and never takes a touch
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  GRACE_MS,
  HEAVY_ENTER,
  TRANSITION_SPECS,
  TransitionController,
  type TransitionEnv,
  type TransitionKind,
  type TransitionView,
} from '../src/core/TransitionController';
import { ScreenTransition, transitionFrames } from '../src/ui/Transition';

/** A tiny deterministic clock + timer queue (lets a test "lose" clearTimeout or setTimeout on purpose). */
function fakeEnv(o: { reduced?: boolean; loseClear?: boolean; loseTimers?: boolean } = {}) {
  let now = 0;
  let id = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const sfx = vi.fn();
  const haptic = vi.fn();
  const env: TransitionEnv & { sfx: typeof sfx; haptic: typeof haptic } = {
    now: () => now,
    setTimeout: (fn, ms) => {
      const i = ++id;
      if (!o.loseTimers) timers.set(i, { at: now + ms, fn });
      return i;
    },
    clearTimeout: (i) => {
      if (!o.loseClear) timers.delete(i as number);
    },
    reducedMotion: () => !!o.reduced,
    sfx,
    haptic,
  };
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].fn();
    }
    now = end;
  };
  return { env, advance, pending: () => timers.size, setNow: (t: number) => (now = t) };
}

function fakeView() {
  const calls: string[] = [];
  const view: TransitionView & { calls: string[]; last: unknown } = {
    calls,
    last: null,
    show(kind, ms, o) {
      calls.push(`show:${kind}:${ms}`);
      view.last = o;
    },
    clear() {
      calls.push('clear');
    },
  };
  return view;
}

const KINDS: TransitionKind[] = ['instant_retry', 'enter_level', 'near_miss_shock', 'level_clear'];

describe('timing table (fast, with an emotional beat)', () => {
  it('durations sit in the target windows', () => {
    const s = TRANSITION_SPECS;
    expect(s.instant_retry.ms).toBeGreaterThanOrEqual(120);
    expect(s.instant_retry.ms).toBeLessThanOrEqual(200);
    expect(s.enter_level.ms).toBeGreaterThanOrEqual(220);
    expect(s.enter_level.ms).toBeLessThanOrEqual(320);
    expect(HEAVY_ENTER.ms).toBeGreaterThanOrEqual(250);
    expect(HEAVY_ENTER.ms).toBeLessThanOrEqual(350);
    expect(s.level_clear.ms).toBeGreaterThanOrEqual(250);
    expect(s.level_clear.ms).toBeLessThanOrEqual(350);
    expect(s.near_miss_shock.ms).toBeLessThanOrEqual(200);
  });
  it('a retry transition (+ grace) ends before the 0.3 s retry intro: it never adds latency', () => {
    expect(TRANSITION_SPECS.instant_retry.ms + GRACE_MS).toBeLessThan(300);
  });
});

describe('TransitionController: phases', () => {
  it.each(KINDS)('%s: phase during the transition, idle after, the view is cleared', (kind) => {
    const f = fakeEnv();
    const v = fakeView();
    const c = new TransitionController(v, f.env);
    expect(c.phase).toBe('idle');
    const ms = c.play(kind);
    expect(ms).toBe(TRANSITION_SPECS[kind].ms);
    expect(c.phase).toBe(kind);
    expect(c.busy).toBe(true);
    f.advance(ms - 1);
    expect(c.phase).toBe(kind);
    expect(c.remaining()).toBe(1);
    f.advance(GRACE_MS + 1);
    expect(c.phase).toBe('idle');
    expect(c.remaining()).toBe(0);
    expect(v.calls).toEqual([`show:${kind}:${ms}`, 'clear']);
    expect(f.pending()).toBe(0);
  });

  it('enter_level: boss / finale are a bit longer and give a short bump; labels and the tap point reach the view', () => {
    const f = fakeEnv();
    const v = fakeView();
    const c = new TransitionController(v, f.env);
    expect(c.play('enter_level', { label: 'Màn 5' })).toBe(280);
    expect(v.last).toMatchObject({ label: 'Màn 5', variant: 'normal', reduced: false, x: 50, y: 50 });
    expect(f.env.sfx).toHaveBeenLastCalledWith('whoosh');
    expect(f.env.haptic).not.toHaveBeenCalled();
    expect(c.play('enter_level', { label: '⚠️ BOSS', variant: 'boss' })).toBe(HEAVY_ENTER.ms);
    expect(c.play('enter_level', { variant: 'finale' })).toBe(HEAVY_ENTER.ms);
    expect(f.env.haptic).toHaveBeenCalledWith('bump');
    c.play('instant_retry', { x: 140, y: -3 });
    expect(v.last).toMatchObject({ x: 100, y: 0, label: null });
  });

  it('near miss and retry stay silent (Feedback already played the cue on the loss / the press)', () => {
    const f = fakeEnv();
    const c = new TransitionController(fakeView(), f.env);
    c.play('near_miss_shock');
    c.play('instant_retry');
    expect(f.env.sfx).not.toHaveBeenCalled();
    expect(f.env.haptic).not.toHaveBeenCalled();
    c.play('level_clear');
    expect(f.env.sfx).toHaveBeenCalledWith('sparkle');
  });
});

describe('TransitionController: spam & cleanup', () => {
  it('spamming "Thử lại ngay": one pending timer at most, the last one wins, then idle', () => {
    const f = fakeEnv();
    const v = fakeView();
    const c = new TransitionController(v, f.env);
    for (let i = 0; i < 50; i++) {
      c.play('instant_retry');
      f.advance(20); // a finger mashing every 20 ms
      expect(f.pending()).toBe(1);
      expect(c.phase).toBe('instant_retry');
    }
    f.advance(TRANSITION_SPECS.instant_retry.ms + GRACE_MS);
    expect(c.phase).toBe('idle');
    expect(f.pending()).toBe(0);
    expect(v.calls.at(-1)).toBe('clear');
  });

  it('cancel mid-way: idle immediately, its timer is gone', () => {
    const f = fakeEnv();
    const c = new TransitionController(fakeView(), f.env);
    c.play('enter_level');
    f.advance(100);
    c.cancel();
    expect(c.phase).toBe('idle');
    expect(f.pending()).toBe(0);
    c.cancel(); // twice is fine
    expect(c.phase).toBe('idle');
  });

  it('a stale timer (clearTimeout lost) can never end a newer transition early', () => {
    const f = fakeEnv({ loseClear: true });
    const c = new TransitionController(fakeView(), f.env);
    c.play('instant_retry'); // ends at 160 + grace
    f.advance(150);
    c.play('level_clear'); // started at 150, ends at 450 + grace
    f.advance(60); // the stale retry timer fires at 200
    expect(c.phase).toBe('level_clear');
    f.advance(300);
    expect(c.phase).toBe('idle');
  });

  it('watchdog: even with lost timers, the frame loop brings it back to idle', () => {
    const f = fakeEnv({ loseTimers: true });
    const c = new TransitionController(fakeView(), f.env);
    c.play('enter_level');
    f.advance(280 + GRACE_MS);
    c.tick();
    expect(c.phase).toBe('enter_level'); // still within the watchdog margin
    f.advance(GRACE_MS * 4);
    c.tick();
    expect(c.phase).toBe('idle');
  });

  it('random spam of every event never gets stuck between phases (2 000 events)', () => {
    const f = fakeEnv();
    const v = fakeView();
    const c = new TransitionController(v, f.env);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 2000; i++) {
      const r = rnd();
      if (r < 0.7) c.play(KINDS[Math.floor(rnd() * KINDS.length)], { label: 'x', variant: rnd() < 0.2 ? 'boss' : 'normal' });
      else if (r < 0.85) c.cancel();
      else c.tick();
      f.advance(Math.floor(rnd() * 120));
      expect(f.pending()).toBeLessThanOrEqual(1);
      expect(c.phase === 'idle').toBe(f.pending() === 0);
    }
    f.advance(1000);
    expect(c.phase).toBe('idle');
    expect(f.pending()).toBe(0);
    expect(v.calls.at(-1)).toBe('clear');
    expect(c.log.length).toBeLessThanOrEqual(20);
  });
});

describe('reduced motion & optional extras', () => {
  it('prefers-reduced-motion: shorter, opacity only, no near-miss flash, no vibration', () => {
    const f = fakeEnv({ reduced: true });
    const v = fakeView();
    const c = new TransitionController(v, f.env);
    expect(c.play('instant_retry')).toBe(TRANSITION_SPECS.instant_retry.reducedMs);
    expect(v.last).toMatchObject({ reduced: true });
    expect(c.play('enter_level', { variant: 'boss' })).toBe(HEAVY_ENTER.reducedMs);
    expect(f.env.haptic).not.toHaveBeenCalled();
    expect(c.play('near_miss_shock')).toBe(0);
    expect(c.phase).toBe('idle');
    expect(f.pending()).toBe(0);
    for (const k of KINDS) expect(transitionFrames(k, true).frames.every((fr) => !('transform' in fr))).toBe(true);
  });

  it('no audio / haptics / view at all, or throwing ones: the transition still runs and ends', () => {
    const f = fakeEnv();
    const bare: TransitionEnv = { now: f.env.now, setTimeout: f.env.setTimeout, clearTimeout: f.env.clearTimeout, reducedMotion: () => { throw new Error('no matchMedia'); } };
    const c1 = new TransitionController(null, bare);
    expect(c1.play('enter_level', { variant: 'boss' })).toBe(HEAVY_ENTER.ms);
    f.advance(400);
    expect(c1.phase).toBe('idle');
    const broken: TransitionView = { show: () => { throw new Error('x'); }, clear: () => { throw new Error('y'); } };
    const env2 = { ...f.env, sfx: () => { throw new Error('audio'); }, haptic: () => { throw new Error('vibrate'); } };
    const c2 = new TransitionController(broken, env2);
    expect(() => c2.play('enter_level', { variant: 'finale' })).not.toThrow();
    expect(c2.phase).toBe('enter_level');
    f.advance(400);
    expect(c2.phase).toBe('idle');
  });
});

describe('ScreenTransition (view)', () => {
  it('keyframes animate only compositor-friendly properties (transform / opacity)', () => {
    for (const k of KINDS) {
      for (const reduced of [false, true]) {
        for (const fr of transitionFrames(k, reduced).frames) {
          for (const prop of Object.keys(fr)) expect(['transform', 'opacity', 'offset', 'easing']).toContain(prop);
        }
        // every animation ends with nothing on screen: transparent, or (enter_level) slid fully off-screen
        const end = transitionFrames(k, reduced).frames.at(-1)!;
        if (k === 'enter_level' && !reduced) expect(String(end.transform)).toContain('-104%');
        else expect(end.opacity).toBe(0);
      }
    }
  });

  it('show / clear: classes, label, transform-origin = the tap point; a new show cancels the running animation', () => {
    const layer = document.createElement('div');
    const tr = new ScreenTransition(layer);
    const anims: { cancel: ReturnType<typeof vi.fn> }[] = [];
    const animate = vi.fn(() => {
      const a = { cancel: vi.fn() };
      anims.push(a);
      return a as unknown as Animation;
    });
    (tr.node as unknown as { animate: typeof animate }).animate = animate;
    tr.show('instant_retry', 160, { x: 20, y: 80, variant: 'normal', label: null, reduced: false });
    expect(tr.node.className).toBe('scr-tr on k-instant_retry v-normal');
    expect(tr.node.style.transformOrigin).toBe('20% 80%');
    expect((tr.node.querySelector('.scr-tr-label') as HTMLElement).hidden).toBe(true);
    tr.show('enter_level', 320, { x: 50, y: 50, variant: 'boss', label: '⚠️ BOSS · Màn 38', reduced: false });
    expect(anims[0].cancel).toHaveBeenCalled();
    expect(tr.node.className).toBe('scr-tr on k-enter_level v-boss');
    expect(tr.node.textContent).toBe('⚠️ BOSS · Màn 38');
    expect(animate).toHaveBeenLastCalledWith(expect.any(Array), expect.objectContaining({ duration: 320, fill: 'forwards' }));
    tr.clear();
    expect(anims[1].cancel).toHaveBeenCalled();
    expect(tr.node.className).toBe('scr-tr');
    expect(tr.node.getAttribute('aria-hidden')).toBe('true');
  });

  it('without element.animate the layer simply stays invisible (no crash)', () => {
    const layer = document.createElement('div');
    const tr = new ScreenTransition(layer);
    (tr.node as unknown as { animate?: unknown }).animate = undefined;
    expect(() => tr.show('level_clear', 300, { x: 50, y: 50, variant: 'normal', label: '✨ Màn 6 ▶', reduced: false })).not.toThrow();
    tr.clear();
  });

  it('CSS: the layer never takes a touch, is invisible at rest, no clip-path / layout animation, reduced motion calms the jolt', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const block = css.slice(css.indexOf('.scr-tr {'), css.indexOf('}', css.indexOf('.scr-tr {')));
    expect(block).toContain('pointer-events: none !important');
    expect(block).toContain('opacity: 0');
    expect(block).toContain('visibility: hidden');
    expect(css).toContain('.scr-tr * { pointer-events: none !important; }');
    expect(css).not.toMatch(/\.transition\.iris|@keyframes iris/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[^\n]*#stage\.jolt \{ animation: none; \}/);
  });
});
