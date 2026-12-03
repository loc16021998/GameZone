export type PointerEvt = 'down' | 'move' | 'up';
export interface Vec {
  x: number;
  y: number;
}
type Handler = (p: Vec, target: EventTarget | null) => void;
/** Multi-touch handler: every finger, with its pointer id. */
export type TouchHandler = (p: Vec, id: number) => void;

/**
 * Single-pointer input (one finger / mouse), in virtual game units.
 * Tracks position, smoothed velocity and whether the pointer is held.
 */
export class Input {
  down = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  downX = 0;
  downY = 0;

  private id: number | null = null;
  /**
   * True while an 'up' is being delivered that the PLAYER did not do: pointercancel (edge swipe, incoming call),
   * an app switch or a lost focus. Levels that act on release (a button that fires on lift) must ignore it,
   * exactly like a phone never turns a cancelled touch into a click.
   */
  cancelled = false;
  private lastMove = 0;
  private handlers: Record<PointerEvt, Set<Handler>> = { down: new Set(), move: new Set(), up: new Set() };
  /** every finger currently down (multi-touch levels), id → virtual position */
  readonly touches = new Map<number, Vec>();
  private touchHandlers: Record<PointerEvt, Set<TouchHandler>> = { down: new Set(), move: new Set(), up: new Set() };

  constructor(el: HTMLElement, private toVirtual: (cx: number, cy: number) => Vec) {
    el.addEventListener('pointerdown', (e) => {
      this.onDown(e);
      this.onTouchDown(e);
    });
    window.addEventListener('pointermove', (e) => {
      this.onMove(e);
      this.onTouchMove(e);
    }, { passive: true });
    window.addEventListener('pointerup', (e) => {
      this.onUp(e);
      this.onTouchUp(e);
    });
    // system gestures (edge swipe, notification shade, incoming call) cancel the pointer
    window.addEventListener('pointercancel', (e) => {
      this.cancelled = true;
      try {
        this.onUp(e);
        this.onTouchUp(e);
      } finally {
        this.cancelled = false;
      }
    });
    // app switched / tab hidden while a finger was down: the 'up' may never arrive
    document.addEventListener('visibilitychange', () => document.hidden && this.release());
    window.addEventListener('blur', () => this.release());
  }

  /** Force-release the current pointer (emits 'up' so drag/hold logic can finish cleanly). */
  release() {
    this.cancelled = true;
    try {
      // every finger lifts (multi-touch levels must never keep a "held" finger after an app switch)
      for (const [id, p] of [...this.touches]) {
        this.touches.delete(id);
        for (const h of [...this.touchHandlers.up]) h(p, id);
      }
      if (this.id === null) return;
      this.id = null;
      this.down = false;
      this.vx = this.vy = 0;
      this.emit('up', { x: this.x, y: this.y }, null);
    } finally {
      this.cancelled = false;
    }
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  on(evt: PointerEvt, fn: Handler): () => void {
    this.handlers[evt].add(fn);
    return () => this.handlers[evt].delete(fn);
  }

  /** All fingers (multi-touch), not just the first one. */
  onTouch(evt: PointerEvt, fn: TouchHandler): () => void {
    this.touchHandlers[evt].add(fn);
    return () => this.touchHandlers[evt].delete(fn);
  }

  /** The device can report 2+ fingers at once (false on desktop / some old phones). */
  get multiTouch() {
    return (navigator.maxTouchPoints ?? 0) >= 2;
  }

  /** Forget the current pointer, so a finger that is still held from the previous screen is ignored. */
  reset() {
    this.touches.clear();
    this.id = null;
    this.down = false;
    this.vx = this.vy = 0;
  }

  /** Called every frame: velocity decays when the finger stops sending move events. */
  update(dt: number) {
    if (performance.now() - this.lastMove > 40) {
      const d = Math.exp(-12 * dt);
      this.vx *= d;
      this.vy *= d;
    }
  }

  private emit(evt: PointerEvt, p: Vec, target: EventTarget | null) {
    for (const h of [...this.handlers[evt]]) h(p, target);
  }

  private onTouchDown(e: PointerEvent) {
    if (this.touches.has(e.pointerId) || this.touches.size >= 5) return;
    const p = this.toVirtual(e.clientX, e.clientY);
    this.touches.set(e.pointerId, p);
    for (const h of [...this.touchHandlers.down]) h(p, e.pointerId);
  }

  private onTouchMove(e: PointerEvent) {
    if (!this.touches.has(e.pointerId)) return;
    const p = this.toVirtual(e.clientX, e.clientY);
    this.touches.set(e.pointerId, p);
    for (const h of [...this.touchHandlers.move]) h(p, e.pointerId);
  }

  private onTouchUp(e: PointerEvent) {
    if (!this.touches.has(e.pointerId)) return;
    this.touches.delete(e.pointerId);
    const p = this.toVirtual(e.clientX, e.clientY);
    for (const h of [...this.touchHandlers.up]) h(p, e.pointerId);
  }

  private onDown(e: PointerEvent) {
    if (this.id !== null) return;
    this.id = e.pointerId;
    const p = this.toVirtual(e.clientX, e.clientY);
    this.x = this.downX = p.x;
    this.y = this.downY = p.y;
    this.vx = this.vy = 0;
    this.down = true;
    this.lastMove = performance.now();
    this.emit('down', p, e.target);
  }

  private onMove(e: PointerEvent) {
    if (e.pointerId !== this.id) return;
    const p = this.toVirtual(e.clientX, e.clientY);
    const now = performance.now();
    const dt = Math.max(0.008, (now - this.lastMove) / 1000);
    this.lastMove = now;
    const k = 0.35;
    this.vx += ((p.x - this.x) / dt - this.vx) * k;
    this.vy += ((p.y - this.y) / dt - this.vy) * k;
    this.x = p.x;
    this.y = p.y;
    this.emit('move', p, e.target);
  }

  private onUp(e: PointerEvent) {
    if (e.pointerId !== this.id) return;
    this.id = null;
    this.down = false;
    const p = this.toVirtual(e.clientX, e.clientY);
    this.emit('up', p, e.target);
  }
}
