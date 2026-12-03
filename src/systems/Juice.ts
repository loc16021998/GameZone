import { C, FONT, rand } from '../core/draw';
import type { Vec } from '../core/Input';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: string; grav: number;
  rect: boolean; rot: number; vr: number;
}
interface FloatText { x: number; y: number; vy: number; life: number; max: number; text: string; color: string; size: number }

export interface BurstOpts {
  count?: number;
  colors?: string[];
  speed?: number;
  size?: number;
  grav?: number;
  life?: number;
  rect?: boolean;
  /** Bias direction in radians; omitted = all directions. */
  dir?: number;
  spread?: number;
}

/** Remove dead items in place (no new array every frame = no GC churn during play). */
function compact<T extends { life: number }>(arr: T[]) {
  let w = 0;
  for (let r = 0; r < arr.length; r++) if (arr[r].life > 0) arr[w++] = arr[r];
  arr.length = w;
}

const RIPPLE_T = 0.28;

/** "Game feel" helpers: screen shake, particles, floating text. Rendered inside the camera. */
export class Juice {
  offset: Vec = { x: 0, y: 0 };
  private parts: Particle[] = [];
  private texts: FloatText[] = [];
  /** touch acknowledgement rings (real time, so they stay snappy during slow-mo) */
  private ripples: { x: number; y: number; t: number }[] = [];
  private shakeT = 0;
  private shakeDur = 1;
  private shakeAmp = 0;

  shake(amp: number, dur = 0.3) {
    if (amp >= this.shakeAmp * (this.shakeT / this.shakeDur)) {
      this.shakeAmp = amp;
      this.shakeT = this.shakeDur = dur;
    }
  }

  burst(x: number, y: number, o: BurstOpts = {}) {
    const n = o.count ?? 12;
    const colors = o.colors ?? [C.yellow, C.red, C.teal];
    for (let i = 0; i < n; i++) {
      const a = o.dir === undefined ? rand(0, Math.PI * 2) : o.dir + rand(-1, 1) * (o.spread ?? 0.6);
      const sp = (o.speed ?? 220) * rand(0.4, 1);
      const life = (o.life ?? 0.8) * rand(0.6, 1);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life,
        size: (o.size ?? 5) * rand(0.6, 1.2), color: colors[i % colors.length], grav: o.grav ?? 600,
        rect: o.rect ?? false, rot: rand(0, 6), vr: rand(-10, 10),
      });
    }
  }

  confetti(x: number, y: number) {
    this.burst(x, y, { count: 40, speed: 420, size: 7, grav: 500, life: 1.4, rect: true, dir: -Math.PI / 2, spread: 1.3,
      colors: [C.yellow, C.red, C.teal, C.purple, C.blue] });
  }

  text(x: number, y: number, s: string, color: string = C.ink, size = 22) {
    this.texts.push({ x, y, vy: -60, life: 0.9, max: 0.9, text: s, color, size });
  }

  /** Instant "I felt that" ring where a finger lands (drawn the very next frame). */
  ripple(x: number, y: number) {
    this.ripples.push({ x, y, t: 0 });
    if (this.ripples.length > 6) this.ripples.shift();
  }

  /** Live effect count (particles + texts + ripples), for reset checks. */
  get active() {
    return this.parts.length + this.texts.length + this.ripples.length + (this.shakeT > 0 ? 1 : 0);
  }

  clear() {
    this.parts = [];
    this.texts = [];
    this.ripples = [];
    this.shakeT = 0;
    this.offset = { x: 0, y: 0 };
  }

  update(dt: number) {
    for (const p of this.parts) {
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    compact(this.parts);
    for (const t of this.texts) {
      t.y += t.vy * dt;
      t.vy *= Math.exp(-3 * dt);
      t.life -= dt;
    }
    compact(this.texts);
  }

  /** Shake runs on REAL time, so it keeps shaking during hit-stop / slow-mo. */
  updateShake(realDt: number) {
    for (const r of this.ripples) r.t += realDt;
    if (this.ripples.length && this.ripples[0].t > RIPPLE_T) this.ripples = this.ripples.filter((r) => r.t <= RIPPLE_T);
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - realDt);
      const a = this.shakeAmp * (this.shakeT / this.shakeDur);
      this.offset = { x: rand(-a, a), y: rand(-a, a) };
    } else {
      this.offset = { x: 0, y: 0 };
    }
  }

  render(g: CanvasRenderingContext2D) {
    for (const r of this.ripples) {
      const k = r.t / RIPPLE_T;
      if (k > 1) continue;
      g.strokeStyle = `rgba(45,34,53,${(0.4 * (1 - k)).toFixed(3)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(r.x, r.y, 10 + 22 * k, 0, Math.PI * 2);
      g.stroke();
    }
    for (const p of this.parts) {
      g.globalAlpha = Math.min(1, (p.life / p.max) * 2);
      g.fillStyle = p.color;
      if (p.rect) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        g.restore();
      } else {
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    for (const t of this.texts) {
      const k = t.life / t.max;
      g.globalAlpha = Math.min(1, k * 2.5);
      const sc = 1 + (1 - k) * 0.15;
      g.font = `800 ${t.size * sc}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 5;
      g.strokeStyle = C.white;
      g.strokeText(t.text, t.x, t.y);
      g.fillStyle = t.color;
      g.fillText(t.text, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}
