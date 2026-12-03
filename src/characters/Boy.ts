import { C, circle, text } from '../core/draw';
import type { Vec } from '../core/Input';

export type Mood =
  | 'neutral' | 'happy' | 'smug' | 'nervous' | 'panic' | 'cry' | 'sleepy' | 'shock' | 'focus' | 'dazed'
  /** eyes shut mid-blink, still smiling (photo level) */
  | 'blink';

export interface BoyOpts {
  /** Animation time in seconds (defaults to wall clock). */
  t?: number;
  /** World point the eyes look at. */
  look?: Vec | null;
  /** Draw the shirt/torso (default true). */
  body?: boolean;
  /**
   * Cosmetic accessory (emoji) from the Locker. Only menu / cards / share image pass it:
   * levels never do, so the play screen stays clean.
   */
  hat?: { emoji: string; anchor: 'top' | 'eyes' } | null;
}

const HAIR = '#3b2a20';
const CHEEK = 'rgba(255,110,110,0.35)';
const TEAR = '#7cc8ff';

/**
 * The kid. (x, y) is the head centre; s = scale (head radius = 40 * s).
 * With body, the drawing reaches about 84 * s below the head centre.
 */
export function drawBoy(g: CanvasRenderingContext2D, x: number, y: number, s: number, mood: Mood, o: BoyOpts = {}) {
  const t = o.t ?? performance.now() / 1000;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.lineJoin = 'round';
  g.lineCap = 'round';

  if (o.body !== false) {
    g.fillStyle = C.yellow;
    g.beginPath();
    g.roundRect(-30, 32, 60, 52, 20);
    g.fill();
    g.stroke();
    g.fillStyle = C.white;
    g.beginPath();
    g.moveTo(-12, 34);
    g.lineTo(0, 46);
    g.lineTo(12, 34);
    g.closePath();
    g.fill();
    g.stroke();
  }

  const jitter = mood === 'panic' || mood === 'shock' ? Math.sin(t * 70) * 1.3 : 0;
  const bob = mood === 'sleepy' ? Math.sin(t * 1.6) * 2 : Math.sin(t * 3) * 1.2;
  g.translate(jitter, bob);

  // ears + head
  g.fillStyle = C.skin;
  circle(g, -40, 4, 9); g.fill(); g.stroke();
  circle(g, 40, 4, 9); g.fill(); g.stroke();
  circle(g, 0, 0, 40); g.fill(); g.stroke();

  // hair cap with a zig-zag fringe + cowlick
  g.fillStyle = HAIR;
  g.beginPath();
  g.arc(0, 0, 40, Math.PI * 1.03, Math.PI * 1.97);
  const fringe = [[38, -12], [26, -20], [18, -12], [8, -22], [-2, -14], [-12, -24], [-20, -14], [-30, -20], [-38, -10]];
  for (const [px, py] of fringe) g.lineTo(px, py);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(2, -39);
  g.quadraticCurveTo(6, -58, 18, -54);
  g.quadraticCurveTo(10, -50, 12, -44);
  g.stroke();

  g.fillStyle = CHEEK;
  circle(g, -24, 12, 7); g.fill();
  circle(g, 24, 12, 7); g.fill();

  let lx = 0;
  let ly = 0;
  if (o.look) {
    const dx = o.look.x - x;
    const dy = o.look.y - y;
    const d = Math.hypot(dx, dy) || 1;
    lx = (dx / d) * 2.5;
    ly = (dy / d) * 2.5;
  }
  face(g, mood, t, lx, ly);
  if (o.hat) drawAccessory(g, o.hat, t);
  g.restore();
}

function drawAccessory(g: CanvasRenderingContext2D, hat: { emoji: string; anchor: 'top' | 'eyes' }, t: number) {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (hat.anchor === 'eyes') {
    g.font = '44px sans-serif';
    g.fillText(hat.emoji, 0, -1);
  } else {
    // sits on the hair, with a little wobble so it looks loosely balanced
    g.translate(0, -44);
    g.rotate(Math.sin(t * 2.2) * 0.06 - 0.08);
    g.font = '46px sans-serif';
    g.fillText(hat.emoji, 0, -6);
  }
  g.restore();
}

function dotEyes(g: CanvasRenderingContext2D, r: number, lx: number, ly: number) {
  g.fillStyle = C.ink;
  circle(g, -14 + lx, -2 + ly, r); g.fill();
  circle(g, 14 + lx, -2 + ly, r); g.fill();
}

function bigEyes(g: CanvasRenderingContext2D, r: number, pr: number, lx: number, ly: number) {
  for (const ex of [-14, 14]) {
    g.fillStyle = C.white;
    circle(g, ex, -3, r); g.fill(); g.stroke();
    g.fillStyle = C.ink;
    circle(g, ex + lx * 1.2, -3 + ly * 1.2, pr); g.fill();
  }
}

function sweat(g: CanvasRenderingContext2D, x: number, y: number) {
  g.fillStyle = TEAR;
  g.beginPath();
  g.moveTo(x, y - 9);
  g.quadraticCurveTo(x + 7, y + 2, x, y + 4);
  g.quadraticCurveTo(x - 7, y + 2, x, y - 9);
  g.fill();
  g.lineWidth = 2;
  g.stroke();
  g.lineWidth = 3;
}

function face(g: CanvasRenderingContext2D, mood: Mood, t: number, lx: number, ly: number) {
  g.strokeStyle = C.ink;
  switch (mood) {
    case 'neutral':
      dotEyes(g, 4.5, lx, ly);
      g.beginPath(); g.arc(0, 14, 8, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
      break;
    case 'happy':
      g.beginPath(); g.arc(-14, 0, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.beginPath(); g.arc(14, 0, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.fillStyle = C.ink;
      g.beginPath(); g.moveTo(-12, 14); g.quadraticCurveTo(0, 34, 12, 14); g.closePath(); g.fill();
      g.fillStyle = C.red;
      g.beginPath(); g.arc(0, 22, 5, 0, Math.PI); g.fill();
      break;
    case 'smug':
      dotEyes(g, 4.5, lx, ly + 1.5);
      g.fillStyle = C.skin;
      g.fillRect(-21, -9, 14, 6); g.fillRect(7, -9, 14, 6);
      g.beginPath(); g.moveTo(-21, -3); g.lineTo(-7, -3); g.moveTo(7, -3); g.lineTo(21, -3); g.stroke();
      g.beginPath(); g.moveTo(6, -16); g.lineTo(20, -20); g.stroke();
      g.beginPath(); g.moveTo(-8, 18); g.quadraticCurveTo(4, 22, 12, 12); g.stroke();
      break;
    case 'nervous':
      dotEyes(g, 4, lx, ly);
      g.beginPath(); g.moveTo(-20, -14); g.lineTo(-9, -17); g.moveTo(20, -14); g.lineTo(9, -17); g.stroke();
      g.beginPath();
      g.moveTo(-10, 18);
      for (let i = 1; i <= 4; i++) g.lineTo(-10 + i * 5, 18 + (i % 2 ? -3 : 0));
      g.stroke();
      sweat(g, 32, -18 + ((t * 20) % 6));
      break;
    case 'panic':
      bigEyes(g, 9, 2.5, lx, ly);
      g.fillStyle = C.ink;
      g.beginPath(); g.ellipse(0, 20, 7, 9, 0, 0, Math.PI * 2); g.fill();
      sweat(g, 34, -18);
      sweat(g, -34, -14);
      break;
    case 'shock':
      bigEyes(g, 8, 3, lx, ly);
      g.beginPath(); g.moveTo(-20, -18); g.lineTo(-8, -22); g.moveTo(20, -18); g.lineTo(8, -22); g.stroke();
      g.fillStyle = C.ink;
      g.beginPath(); g.ellipse(0, 22, 8, 12, 0, 0, Math.PI * 2); g.fill();
      break;
    case 'cry': {
      g.beginPath();
      g.moveTo(-20, -6); g.lineTo(-10, -1); g.lineTo(-20, 3);
      g.moveTo(20, -6); g.lineTo(10, -1); g.lineTo(20, 3);
      g.stroke();
      g.fillStyle = TEAR;
      const k = (t * 3) % 1;
      for (const ex of [-16, 16]) {
        g.fillRect(ex - 3, 4, 6, 14 + k * 16);
        circle(g, ex, 20 + k * 16, 4); g.fill();
      }
      g.fillStyle = C.ink;
      g.beginPath(); g.moveTo(-12, 22); g.quadraticCurveTo(0, 8, 12, 22); g.closePath(); g.fill();
      break;
    }
    case 'blink':
      g.beginPath(); g.moveTo(-20, -1); g.lineTo(-8, -1); g.moveTo(8, -1); g.lineTo(20, -1); g.stroke();
      g.beginPath(); g.arc(0, 14, 8, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
      break;
    case 'dazed': {
      // "...what just happened?": blank wide eyes drifting apart, raised brows, tiny mouth, orbiting "?"
      for (const [ex, ph] of [[-14, 0], [14, 2.2]]) {
        g.fillStyle = C.white;
        circle(g, ex, -3, 8.5); g.fill(); g.stroke();
        g.fillStyle = C.ink;
        circle(g, ex + Math.cos(t * 1.7 + ph) * 3.5, -3 + Math.sin(t * 2.3 + ph) * 3.5, 2.3); g.fill();
      }
      g.beginPath(); g.moveTo(-22, -20); g.lineTo(-8, -21); g.moveTo(22, -20); g.lineTo(8, -21); g.stroke();
      g.fillStyle = C.ink;
      g.beginPath(); g.ellipse(4, 20, 3, 4, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 3; i++) {
        const a = t * 1.8 + i * 2.1;
        text(g, '?', Math.cos(a) * 46, -46 + Math.sin(a) * 9, 15 + i * 2, C.purple);
      }
      break;
    }
    case 'sleepy':
      g.beginPath(); g.moveTo(-20, 0); g.lineTo(-8, 0); g.moveTo(8, 0); g.lineTo(20, 0); g.stroke();
      g.beginPath(); g.ellipse(0, 18, 4, 5, 0, 0, Math.PI * 2); g.stroke();
      text(g, 'z', 44, -34 - ((t * 10) % 10), 16, C.ink);
      text(g, 'Z', 56, -50 - ((t * 10) % 10), 22, C.ink);
      break;
    case 'focus':
      dotEyes(g, 4.5, lx, ly);
      g.beginPath(); g.moveTo(-21, -15); g.lineTo(-8, -11); g.moveTo(21, -15); g.lineTo(8, -11); g.stroke();
      g.beginPath(); g.moveTo(-7, 18); g.lineTo(7, 18); g.stroke();
      g.fillStyle = '#ff8a8a';
      g.beginPath(); g.ellipse(6, 21, 4, 3, 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      break;
  }
}
