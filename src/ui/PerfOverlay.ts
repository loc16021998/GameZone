/**
 * `?perf` overlay for checking performance on a real phone (no DevTools needed):
 *   fps       : smoothed frames per second
 *   worst     : slowest frame in the last 2 s (ms): spikes = jank
 *   upd / ren : time spent in logic vs. rendering per frame (ms)
 *   tap→frame : input latency: from the pointerdown event to the end of the next rendered frame
 *   voices    : live audio nodes (should drop back to ~0 after sounds end)
 *   levels    : level DOM roots mounted (must be 0 or 1: >1 = leak)
 * The same numbers are exposed as `window.__perf()` for automated tests.
 */
export class PerfOverlay {
  private box = document.createElement('div');
  private fps = 60;
  private worst = 0;
  private worstWindow = 0;
  private upd = 0;
  private ren = 0;
  private lastLat = -1;
  private maxLat = 0;
  private pendingDown = -1;
  private nextPaint = 0;

  constructor(private extra: () => Record<string, string | number>) {
    this.box.className = 'perf-overlay';
    document.body.appendChild(this.box);
    window.addEventListener('pointerdown', (e) => (this.pendingDown = e.timeStamp), { capture: true, passive: true });
    (window as unknown as { __perf: () => object }).__perf = () => this.snapshot();
  }

  frame(realDt: number, updMs: number, renMs: number) {
    if (realDt > 0) this.fps += (1 / realDt - this.fps) * 0.08;
    const ms = realDt * 1000;
    this.worstWindow = Math.max(this.worstWindow, ms);
    this.upd += (updMs - this.upd) * 0.1;
    this.ren += (renMs - this.ren) * 0.1;
    if (this.pendingDown >= 0) {
      this.lastLat = performance.now() - this.pendingDown;
      this.maxLat = Math.max(this.maxLat, this.lastLat);
      this.pendingDown = -1;
    }
    const now = performance.now();
    if (now < this.nextPaint) return;
    this.nextPaint = now + 2000;
    this.worst = this.worstWindow;
    this.worstWindow = 0;
    this.paint();
  }

  private snapshot() {
    return {
      fps: Math.round(this.fps),
      worstMs: Math.round(this.worst),
      updMs: +this.upd.toFixed(2),
      renMs: +this.ren.toFixed(2),
      tapToFrameMs: Math.round(this.lastLat),
      tapToFrameMaxMs: Math.round(this.maxLat),
      ...this.extra(),
    };
  }

  private paint() {
    const s = this.snapshot();
    this.box.textContent =
      `${s.fps}fps worst ${s.worstMs}ms | upd ${s.updMs} ren ${s.renMs}ms | tap→frame ${s.tapToFrameMs}ms (max ${s.tapToFrameMaxMs}) | ` +
      Object.entries(this.extra()).map(([k, v]) => `${k}:${v}`).join(' ');
    this.box.classList.toggle('warn', s.fps < 50 || s.worstMs > 50);
  }
}
