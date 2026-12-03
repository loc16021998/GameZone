/**
 * On-device debug overlay, for testing on a real phone without a cable.
 *
 * Turn on: `?debug` in the URL, OR the hidden switch in the dev stats panel
 * (5 quick taps on the game title → "🐞 Debug overlay"), which is remembered on that device.
 *
 * Shows (refreshed 4×/s, text only, pointer-events: none so it never steals a tap):
 *   fps (1 s average + worst frame), long tasks, canvas DPR
 *   state machine state / play phase / mode / level
 *   real viewport: innerWidth×innerHeight, visualViewport (+ zoom), screen, orientation, display mode
 *   safe-area insets (notch / home bar), stage size, virtual 360×H, scale, compact layout flag
 *   last touch: event, pointer type + id, CSS → virtual coordinates, target, how long ago,
 *   fingers currently down, down / up / cancel counters
 *   audio context state + live voices, JS heap (Chrome)
 * plus a ring where the last finger went down (to spot "my tap landed somewhere else").
 */
import { SafeStorage } from '../core/SafeStorage';

const KEY = 'binh-tinh-nao/debug';

export interface DebugInfo {
  state: string;
  mode: string;
  level: string;
  dpr: number;
  scale: number;
  vw: number;
  vh: number;
  audio: string;
  voices: number;
  toVirtual: (x: number, y: number) => { x: number; y: number };
}

export const DebugFlag = {
  get on(): boolean {
    try {
      return new URLSearchParams(location.search).has('debug') || SafeStorage.read<unknown>(KEY) === 1;
    } catch {
      return false;
    }
  },
  set(on: boolean) {
    SafeStorage.write(KEY, on ? 1 : 0);
  },
};

export class DebugOverlay {
  private box = document.createElement('div');
  private ring = document.createElement('div');
  private probe = document.createElement('div');
  private frames: number[] = [];
  private worst = 0;
  private longTasks = 0;
  private nextPaint = 0;
  private fingers = new Set<number>();
  private counts = { down: 0, up: 0, cancel: 0 };
  private last: { type: string; pt: string; id: number; x: number; y: number; target: string; at: number } | null = null;
  private offs: (() => void)[] = [];

  constructor(private info: () => DebugInfo) {
    this.box.className = 'debug-overlay';
    this.ring.className = 'debug-ring';
    // reads env(safe-area-inset-*) through computed padding
    this.probe.className = 'debug-probe';
    document.body.append(this.box, this.ring, this.probe);
    const onPtr = (e: PointerEvent) => {
      const type = e.type.replace('pointer', '');
      if (type === 'move') return;
      if (type === 'down') this.fingers.add(e.pointerId);
      else this.fingers.delete(e.pointerId);
      if (type === 'down' || type === 'up' || type === 'cancel') this.counts[type]++;
      // the target may be window / document (no tagName) for releases outside the page content
      const t = e.target instanceof Element ? e.target : null;
      this.last = {
        type,
        pt: e.pointerType,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        target: t ? `${t.tagName.toLowerCase()}${typeof t.className === 'string' && t.className ? '.' + t.className.split(' ')[0] : ''}` : 'window',
        at: performance.now(),
      };
      if (type === 'down') {
        this.ring.style.transform = `translate(${e.clientX - 18}px, ${e.clientY - 18}px)`;
        this.ring.classList.remove('hit');
        void this.ring.offsetWidth;
        this.ring.classList.add('hit');
      }
    };
    for (const ev of ['pointerdown', 'pointerup', 'pointercancel'] as const) {
      window.addEventListener(ev, onPtr, { capture: true, passive: true });
      this.offs.push(() => window.removeEventListener(ev, onPtr, { capture: true }));
    }
    try {
      const po = new PerformanceObserver((l) => (this.longTasks += l.getEntries().length));
      po.observe({ type: 'longtask', buffered: false });
      this.offs.push(() => po.disconnect());
    } catch {
      /* Safari: no long task API */
    }
  }

  frame(realDt: number) {
    const now = performance.now();
    if (realDt > 0) {
      this.frames.push(now);
      this.worst = Math.max(this.worst, realDt * 1000);
    }
    while (this.frames.length && this.frames[0] < now - 1000) this.frames.shift();
    if (now < this.nextPaint) return;
    this.nextPaint = now + 250;
    this.paint(now);
  }

  private paint(now: number) {
    const i = this.info();
    const vv = window.visualViewport;
    const cs = getComputedStyle(this.probe);
    const inset = ['Top', 'Right', 'Bottom', 'Left'].map((s) => Math.round(parseFloat(cs[`padding${s}` as 'paddingTop']) || 0)).join('/');
    const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone ? 'standalone' : 'browser';
    const orient = matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape';
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    const l = this.last;
    let touch = 'no touch yet';
    if (l) {
      const v = i.toVirtual(l.x, l.y);
      touch = `${l.type} ${l.pt}#${l.id} @${Math.round(l.x)},${Math.round(l.y)} → v${Math.round(v.x)},${Math.round(v.y)} on ${l.target} · ${((now - l.at) / 1000).toFixed(1)}s ago`;
    }
    const fps = this.frames.length;
    this.box.textContent = [
      `🐞 ${fps} fps · worst ${Math.round(this.worst)} ms · long tasks ${this.longTasks} · dpr ${i.dpr}`,
      `state ${i.state} · mode ${i.mode} · ${i.level}`,
      `view ${innerWidth}×${innerHeight} · vv ${vv ? `${Math.round(vv.width)}×${Math.round(vv.height)} ×${vv.scale.toFixed(2)}` : '-'} · screen ${screen.width}×${screen.height} · ${orient} · ${standalone}`,
      `safe T/R/B/L ${inset} · stage ${Math.round(360 * i.scale)}×${Math.round(i.vh * i.scale)} = v${i.vw}×${i.vh} ×${i.scale.toFixed(3)}`,
      `touch ${touch}`,
      `fingers ${this.fingers.size} · down ${this.counts.down} up ${this.counts.up} cancel ${this.counts.cancel} · audio ${i.audio} ${i.voices}v${mem ? ` · heap ${(mem.usedJSHeapSize / 1e6).toFixed(1)}MB` : ''}`,
    ].join('\n');
    this.box.classList.toggle('warn', fps < 50 || this.worst > 50);
    this.worst = 0;
  }

  destroy() {
    this.offs.forEach((f) => f());
    this.box.remove();
    this.ring.remove();
    this.probe.remove();
  }
}
