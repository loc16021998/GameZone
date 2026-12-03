/**
 * TrollUILayer: the "disloyal interface".
 *
 * Any element can opt in declaratively:
 *   <button data-troll="dodge sass wobble" data-troll-key="exit" data-troll-face="😏">✕</button>
 *
 *   dodge  : steps away from an approaching finger (max MAX_DODGE px)
 *   wobble : trembles while the level is under time pressure (or data-troll-wobble="on")
 *   sass   : sarcastic bubble (lines from i18n by data-troll-key) + optional face swap
 *
 * SAFETY GUARANTEES (the player must never lose a valid action):
 *   1. Every trollable element gets an invisible hit-slop of HIT_SLOP px (CSS ::before),
 *      and MAX_DODGE < HIT_SLOP, so its ORIGINAL footprint is always still tappable.
 *   2. An element never moves while a press started on it (no "moving target" taps).
 *   3. Only transform / text / a pointer-events:none bubble change. Never disabled, never hidden.
 */
import type { TrollConfig } from '../config/effects';
import { pick } from '../core/draw';

const HIT_SLOP = 14; // keep in sync with [data-troll]::before in styles.css
const MAX_DODGE = 10;
const NEAR = 70; // virtual px from the element's edge
const SASS_TIME = 1.4;

if (MAX_DODGE >= HIT_SLOP) throw new Error('TrollUILayer: MAX_DODGE must be < HIT_SLOP');

interface ElState {
  ox: number;
  oy: number;
  phase: number;
  sassUntil: number;
  sassText: string;
  wasNear: boolean;
  origText?: string;
}

export class TrollUILayer {
  private cfg: TrollConfig = { enabled: false, dodge: false, wobble: false, sass: false, intensity: 0 };
  private states = new WeakMap<HTMLElement, ElState>();
  private pointer = { x: -1e4, y: -1e4, at: -1e9, mouse: false, target: null as Element | null };
  private tension = false;
  private t = 0;
  /** nothing is moving / talking: skip the per-frame layout reads until something happens */
  private settled = true;
  private busyUntil = 0;

  constructor(
    private root: HTMLElement,
    private scale: () => number,
    private lines: (key: string) => string[],
  ) {
    const track = (e: PointerEvent) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.at = this.t;
      this.pointer.mouse = e.pointerType === 'mouse';
    };
    window.addEventListener('pointermove', track, { passive: true });
    window.addEventListener('pointerdown', (e) => {
      track(e);
      this.pointer.target = e.target as Element;
    }, { capture: true, passive: true });
    const release = () => (this.pointer.target = null);
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointercancel', release, { passive: true });
  }

  configure(cfg: TrollConfig) {
    this.cfg = cfg;
    if (!cfg.enabled) this.resetAll();
  }

  /** Time pressure: trembling HUD. */
  setTension(on: boolean) {
    this.tension = on;
  }

  /** Make every element with data-troll-key=key say something for a while. */
  poke(key: string, seconds = 2) {
    if (!this.cfg.enabled || !this.cfg.sass) return;
    for (const el of this.root.querySelectorAll<HTMLElement>(`[data-troll-key="${key}"]`)) {
      const st = this.state(el);
      st.sassUntil = this.t + seconds;
      st.sassText = pick(this.lines(key));
      this.busyUntil = Math.max(this.busyUntil, st.sassUntil);
    }
  }

  update(realDt: number) {
    this.t += realDt;
    if (!this.cfg.enabled) return;
    const s = this.scale();
    const p = this.pointer;
    const pointerFresh = p.mouse || this.t - p.at < 0.6;
    // Idle (no recent finger, no time pressure, nobody talking, all at rest): nothing can change,
    // so don't touch the DOM at all. Saves a querySelectorAll + N layout reads every frame.
    if (!pointerFresh && !this.tension && this.t > this.busyUntil && this.settled) return;
    const k = Math.min(1, realDt * 14);

    // Pass 1: READ all layout first. Pass 2 below only WRITES. Interleaving the two would force
    // a synchronous re-layout per element every frame (layout thrashing).
    const els = [...this.root.querySelectorAll<HTMLElement>('[data-troll]')];
    let still = true;
    if (!els.length) return;
    const rects = els.map((el) => el.getBoundingClientRect());

    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const rect = rects[i];
      if (!rect.width) continue; // hidden
      const modes = el.dataset.troll!.split(' ');
      const st = this.state(el);
      // centre of the element *without* our own offset
      const cx = rect.left + rect.width / 2 - st.ox * s;
      const cy = rect.top + rect.height / 2 - st.oy * s;
      const dx = (cx - p.x) / s;
      const dy = (cy - p.y) / s;
      const edge = Math.max(0, Math.hypot(dx, dy) - Math.min(rect.width, rect.height) / (2 * s));
      const held = !!p.target && el.contains(p.target);
      const near = pointerFresh && edge < NEAR && !held;

      // dodge (frozen while held)
      if (!held) {
        let tx = 0;
        let ty = 0;
        if (near && this.cfg.dodge && modes.includes('dodge')) {
          const len = Math.hypot(dx, dy) || 1;
          const amt = (1 - edge / NEAR) * MAX_DODGE * this.cfg.intensity;
          tx = (dx / len) * amt;
          ty = (dy / len) * amt;
        }
        st.ox += (tx - st.ox) * k;
        st.oy += (ty - st.oy) * k;
        const m = Math.hypot(st.ox, st.oy);
        if (m > MAX_DODGE) {
          st.ox *= MAX_DODGE / m;
          st.oy *= MAX_DODGE / m;
        }
      }

      // wobble
      const shaky = this.cfg.wobble && modes.includes('wobble') && (this.tension || el.dataset.trollWobble === 'on');
      const rot = shaky ? Math.sin(this.t * 32 + st.phase) * 2.2 * this.cfg.intensity : 0;
      const moved = Math.abs(st.ox) > 0.05 || Math.abs(st.oy) > 0.05 || rot !== 0;
      const tf = moved ? `translate(${st.ox.toFixed(2)}px, ${st.oy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)` : '';
      if (el.style.transform !== tf) el.style.transform = tf;
      if (moved || near) still = false;

      // sass
      if (this.cfg.sass && modes.includes('sass')) {
        if (near && !st.wasNear && this.t > st.sassUntil) {
          st.sassUntil = this.t + SASS_TIME;
          st.sassText = pick(this.lines(el.dataset.trollKey ?? 'generic'));
          this.busyUntil = Math.max(this.busyUntil, st.sassUntil);
        }
        const talking = this.t < st.sassUntil;
        if (talking || st.origText !== undefined) still = false;
        if (talking) el.dataset.sass = st.sassText;
        else delete el.dataset.sass;
        this.faceSwap(el, st, talking || near);
      }
      st.wasNear = near;
    }
    this.settled = still;
  }

  /** Swap a text-only element's label for its smug face (data-troll-face) while trolling. */
  private faceSwap(el: HTMLElement, st: ElState, on: boolean) {
    const face = el.dataset.trollFace;
    if (!face || el.children.length) return;
    if (on && st.origText === undefined) {
      st.origText = el.textContent ?? '';
      el.textContent = face;
    } else if (!on && st.origText !== undefined) {
      el.textContent = st.origText;
      st.origText = undefined;
    }
  }

  private state(el: HTMLElement): ElState {
    let st = this.states.get(el);
    if (!st) {
      st = { ox: 0, oy: 0, phase: Math.random() * 6, sassUntil: 0, sassText: '', wasNear: false };
      this.states.set(el, st);
    }
    return st;
  }

  /** Restart: every trolled element back at rest and quiet (no leftover from the last attempt). */
  calm() {
    this.resetAll();
    this.settled = true;
    this.busyUntil = 0;
    this.pointer.target = null;
  }

  private resetAll() {
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-troll]')) {
      const st = this.states.get(el);
      el.style.transform = '';
      delete el.dataset.sass;
      if (st?.origText !== undefined) el.textContent = st.origText;
      this.states.delete(el);
    }
  }
}

export { HIT_SLOP, MAX_DODGE };
