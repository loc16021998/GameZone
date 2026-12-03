import { C, clamp } from './draw';
import type { Vec } from './Input';

/**
 * Owns the canvas and the two DOM layers that sit on top of it.
 *
 * Everything works in *virtual units*: width is always 360, height adapts to
 * the phone (600–800) so tall screens are filled without letterboxing.
 * The camera (zoom + focus + shake) is applied to the canvas AND to the
 * world DOM layer, so DOM buttons inside a level zoom together with the art.
 */
export class Renderer {
  readonly W = 360;
  H = 640;
  scale = 1;
  private camCss = '';
  /** the camera transform currently applied to the DOM layer (debug / tests) */
  get cameraCss() {
    return this.camCss;
  }
  dpr = 1;
  readonly g: CanvasRenderingContext2D;
  readonly worldInner: HTMLDivElement;

  private cam = { zoom: 1, x: 180, y: 320 };
  private target = { zoom: 1, x: 180, y: 320 };
  private shake: Vec = { x: 0, y: 0 };
  /** Daily "🪞 mirror" rule: the whole level (canvas + level DOM) is flipped left↔right. Input is flipped back by Game. */
  mirror = false;
  /** Daily "🌑 dim" rule: a dark vignette over the level. */
  dim = false;

  constructor(
    /** Safe-area container (excludes notch / home indicator). The stage is fitted inside it. */
    private app: HTMLElement,
    private stage: HTMLElement,
    private canvas: HTMLCanvasElement,
    private world: HTMLElement,
    private ui: HTMLElement,
  ) {
    this.g = canvas.getContext('2d')!;
    this.worldInner = document.createElement('div');
    this.worldInner.id = 'world-inner';
    world.appendChild(this.worldInner);
    this.resize();
  }

  resize() {
    const vw = this.app.clientWidth || window.innerWidth;
    const vh = this.app.clientHeight || window.innerHeight;
    this.H = Math.round(clamp((vh / vw) * this.W, 600, 800));
    this.scale = Math.min(vw / this.W, vh / this.H);
    const cw = this.W * this.scale;
    const ch = this.H * this.scale;
    this.stage.style.width = `${cw}px`;
    this.stage.style.height = `${ch}px`;
    // short screens (16:9 and older) get a compact overlay layout
    this.stage.toggleAttribute('data-short', this.H < 690);
    this.sizeCanvas();
    for (const layer of [this.world, this.ui, this.worldInner]) {
      layer.style.width = `${this.W}px`;
      layer.style.height = `${this.H}px`;
    }
    this.world.style.transform = this.ui.style.transform = `scale(${this.scale})`;
    this.resetCamera(true);
  }

  // ---- adaptive resolution -------------------------------------------------
  /** Upper bound for device pixel ratio. 3× screens get 2×: ~2.25× fewer pixels, hardly visible. */
  private dprCap = 2;
  private frameAcc = 0;
  private frameN = 0;
  private slowWindows = 0;

  private sizeCanvas() {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    const cw = this.W * this.scale;
    const ch = this.H * this.scale;
    this.canvas.width = Math.round(cw * this.dpr);
    this.canvas.height = Math.round(ch * this.dpr);
    this.canvas.style.width = `${cw}px`;
    this.canvas.style.height = `${ch}px`;
  }

  /**
   * Called every frame with the real frame time. If the average over ~2 s is slower than
   * ~45 fps, lower the canvas resolution one step (2 → 1.5 → 1). Never goes back up in a
   * session, to avoid oscillating.
   */
  sampleFrame(realDt: number) {
    if (realDt <= 0 || realDt > 0.25) return; // ignore tab switches / first frame
    this.frameAcc += realDt;
    this.frameN++;
    if (this.frameN < 120) return;
    const avg = this.frameAcc / this.frameN;
    this.frameAcc = 0;
    this.frameN = 0;
    this.slowWindows = avg > 1 / 45 ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 2 && this.dprCap > 1 && (window.devicePixelRatio || 1) > 1) {
      this.slowWindows = 0;
      this.dprCap = Math.max(1, this.dprCap - 0.5);
      this.sizeCanvas();
      if (import.meta.env.DEV) console.debug(`[perf] avg ${(1 / avg).toFixed(0)} fps → canvas DPR ${this.dpr}`);
    }
  }

  /** Zoom towards a point (used by near-miss slow motion). */
  focus(p: Vec, zoom: number) {
    const hw = this.W / (2 * zoom);
    const hh = this.H / (2 * zoom);
    this.target = { zoom, x: clamp(p.x, hw, this.W - hw), y: clamp(p.y, hh, this.H - hh) };
  }

  resetCamera(instant = false) {
    this.target = { zoom: 1, x: this.W / 2, y: this.H / 2 };
    if (instant) this.cam = { ...this.target };
  }

  updateCamera(realDt: number, shake: Vec) {
    const k = 1 - Math.exp(-realDt * 9);
    this.cam.zoom += (this.target.zoom - this.cam.zoom) * k;
    this.cam.x += (this.target.x - this.cam.x) * k;
    this.cam.y += (this.target.y - this.cam.y) * k;
    this.shake = shake;
    const { zoom, x, y } = this.cam;
    const tx = this.W / 2 + shake.x - x * zoom;
    const ty = this.H / 2 + shake.y - y * zoom;
    // written only when it changes: an identical style write every frame still costs a style recalc
    const css = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${zoom.toFixed(4)})${this.mirror ? ` translateX(${this.W}px) scaleX(-1)` : ''}`;
    if (css !== this.camCss) {
      this.camCss = css;
      this.worldInner.style.transform = css;
    }
  }

  begin(): CanvasRenderingContext2D {
    const g = this.g;
    const s = this.scale * this.dpr;
    g.setTransform(s, 0, 0, s, 0, 0);
    g.fillStyle = C.cream;
    g.fillRect(0, 0, this.W, this.H);
    g.save();
    g.translate(this.W / 2 + this.shake.x, this.H / 2 + this.shake.y);
    g.scale(this.cam.zoom, this.cam.zoom);
    g.translate(-this.cam.x, -this.cam.y);
    if (this.mirror) {
      g.translate(this.W, 0);
      g.scale(-1, 1);
    }
    return g;
  }

  /** Dark vignette for the daily "dim" rule (drawn after the level, before particles). */
  drawDim(t: number) {
    if (!this.dim) return;
    const g = this.g;
    const grad = g.createRadialGradient(this.W / 2, this.H * 0.45, 40, this.W / 2, this.H * 0.45, this.H * 0.75);
    grad.addColorStop(0, 'rgba(10,8,25,0.15)');
    grad.addColorStop(1, `rgba(10,8,25,${0.82 + Math.sin(t * 1.3) * 0.04})`);
    g.fillStyle = grad;
    g.fillRect(-20, -20, this.W + 40, this.H + 40);
  }

  end() {
    this.g.restore();
  }

  toVirtual(cx: number, cy: number): Vec {
    const r = this.stage.getBoundingClientRect();
    return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
  }
}
